import fs from 'fs'
import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'
import { safeStorage } from 'electron'
import type {
  EmailAccountConfig,
  EmailBatch,
  EmailQueueProgress,
  EmailRecipientJob
} from '../../shared/types'
import { getAppSettings, saveAppSettings } from '../settingsStore'
import { getProject, saveProject } from './projectService'

interface ActiveBatchControl {
  paused: boolean
  cancelled: boolean
}

const activeBatches = new Map<string, ActiveBatchControl>()

/** Encrypts a password using Electron safeStorage when available. */
export function encryptSecret(plain: string): string {
  try {
    if (safeStorage && safeStorage.isEncryptionAvailable()) {
      return `enc:${safeStorage.encryptString(plain).toString('base64')}`
    }
  } catch {
    // Fallback below if safeStorage is unavailable (e.g. headless test env)
  }
  return `b64:${Buffer.from(plain, 'utf8').toString('base64')}`
}

/** Decrypts a stored password without ever exposing it to the renderer. */
export function decryptSecret(stored?: string): string {
  if (!stored) return ''
  if (stored.startsWith('enc:')) {
    const buf = Buffer.from(stored.slice(4), 'base64')
    return safeStorage.decryptString(buf)
  }
  if (stored.startsWith('b64:')) {
    return Buffer.from(stored.slice(4), 'base64').toString('utf8')
  }
  return stored
}

/** Strips encryptedPassword before sending account config to the renderer. */
export function sanitizeAccountForRenderer(
  account?: EmailAccountConfig
): EmailAccountConfig | undefined {
  if (!account) return undefined
  const { encryptedPassword, ...rest } = account
  return {
    ...rest,
    hasPassword: Boolean(encryptedPassword)
  }
}

export function saveEmailAccountConfig(input: {
  email: string
  host: string
  port: number
  secure: boolean
  username: string
  password?: string
  senderName: string
  replyTo?: string
}): EmailAccountConfig {
  const settings = getAppSettings()
  const existing = settings.emailAccount
  const encryptedPassword =
    input.password && input.password.trim().length > 0
      ? encryptSecret(input.password.trim())
      : existing?.encryptedPassword

  const updated: EmailAccountConfig = {
    id: existing?.id || 'default-gmail',
    provider: 'gmail',
    email: input.email.trim(),
    host: input.host.trim() || 'smtp.gmail.com',
    port: Number(input.port) || 465,
    secure: Boolean(input.secure),
    username: input.username.trim() || input.email.trim(),
    encryptedPassword,
    hasPassword: Boolean(encryptedPassword),
    senderName: input.senderName.trim() || input.email.trim(),
    replyTo: input.replyTo?.trim() || '',
    connected: Boolean(input.email.trim() && encryptedPassword),
    lastVerifiedAt: existing?.lastVerifiedAt
  }

  saveAppSettings({ emailAccount: updated })
  return sanitizeAccountForRenderer(updated)!
}

export function disconnectEmailAccountConfig(): void {
  saveAppSettings({ emailAccount: undefined })
}

export function createSmtpTransporter(account: EmailAccountConfig): Transporter {
  const pass = decryptSecret(account.encryptedPassword)
  return nodemailer.createTransport({
    host: account.host || 'smtp.gmail.com',
    port: account.port || 465,
    secure: account.secure ?? true,
    auth: {
      user: account.username || account.email,
      pass
    }
  })
}

export async function testEmailConnection(
  customTransporter?: Transporter
): Promise<{ success: boolean; error?: string }> {
  const settings = getAppSettings()
  const account = settings.emailAccount
  if (!customTransporter && (!account || !account.email || !account.encryptedPassword)) {
    return { success: false, error: 'No Gmail account credentials configured.' }
  }

  try {
    const transporter = customTransporter || createSmtpTransporter(account!)
    await transporter.verify()
    if (account) {
      saveAppSettings({
        emailAccount: {
          ...account,
          connected: true,
          lastVerifiedAt: new Date().toISOString()
        }
      })
    }
    return { success: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: formatSmtpError(msg) }
  }
}

export async function sendTestEmail(
  input: {
    toEmail: string
    subject: string
    html: string
    senderName?: string
    replyTo?: string
  },
  customTransporter?: Transporter
): Promise<{ success: boolean; error?: string }> {
  const settings = getAppSettings()
  const account = settings.emailAccount
  if (!customTransporter && (!account || !account.email || !account.encryptedPassword)) {
    return { success: false, error: 'Gmail account is not connected.' }
  }

  try {
    const transporter = customTransporter || createSmtpTransporter(account!)
    const fromName = input.senderName || account?.senderName || 'CertiFlow'
    const fromEmail = account?.email || 'noreply@example.com'
    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: input.toEmail.trim(),
      replyTo: input.replyTo || account?.replyTo || undefined,
      subject: input.subject,
      html: input.html
    })
    return { success: true }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { success: false, error: formatSmtpError(msg) }
  }
}

function formatSmtpError(raw: string): string {
  const lower = raw.toLowerCase()
  if (lower.includes('535') || lower.includes('invalid login') || lower.includes('username and password not accepted')) {
    return 'Gmail authentication failed (535). Please verify your email address and 16-character App Password.'
  }
  if (lower.includes('421') || lower.includes('too many') || lower.includes('rate')) {
    return 'SMTP rate limit reached. Sending paused/slowed—please wait before retrying.'
  }
  if (lower.includes('econnrefused') || lower.includes('etimedout') || lower.includes('enotfound')) {
    return 'Network connection error. Please check your internet connection and SMTP host/port.'
  }
  return raw
}

function isTemporaryError(raw: string): boolean {
  const lower = raw.toLowerCase()
  return (
    lower.includes('etimedout') ||
    lower.includes('econnreset') ||
    lower.includes('421') ||
    lower.includes('450') ||
    lower.includes('451')
  )
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function recalculateBatchCounts(batch: EmailBatch): EmailBatch {
  let queued = 0
  let submitted = 0
  let failed = 0
  let skipped = 0
  for (const job of batch.jobs) {
    if (job.status === 'queued' || job.status === 'not_started' || job.status === 'processing') {
      queued++
    } else if (job.status === 'submitted') {
      submitted++
    } else if (job.status === 'failed') {
      failed++
    } else if (job.status === 'skipped' || job.status === 'cancelled') {
      skipped++
    }
  }
  return {
    ...batch,
    queuedCount: queued,
    submittedCount: submitted,
    failedCount: failed,
    skippedCount: skipped
  }
}

async function persistBatchToProject(batch: EmailBatch): Promise<void> {
  const project = await getProject(batch.projectId)
  if (!project) return
  const existing = project.emailBatches || []
  const idx = existing.findIndex((b) => b.id === batch.id)
  const nextBatches =
    idx >= 0 ? existing.map((b, i) => (i === idx ? batch : b)) : [batch, ...existing]
  await saveProject({ ...project, emailBatches: nextBatches })
}

export async function processEmailBatch(
  initialBatch: EmailBatch,
  onProgress: (progress: EmailQueueProgress) => void,
  options?: {
    customTransporter?: Transporter
    delayMs?: number
    maxRetries?: number
    skipPersistence?: boolean
  }
): Promise<EmailBatch> {
  const settings = getAppSettings()
  const account = settings.emailAccount
  const delayMs = options?.delayMs ?? settings.emailSendingDelayMs ?? 1200
  const maxRetries = options?.maxRetries ?? settings.emailMaxRetries ?? 2

  if (!options?.customTransporter && (!account || !account.email || !account.encryptedPassword)) {
    throw new Error('Gmail account is not connected. Please configure it in Email Automation.')
  }

  const transporter = options?.customTransporter || createSmtpTransporter(account!)
  const control: ActiveBatchControl = { paused: false, cancelled: false }
  activeBatches.set(initialBatch.id, control)

  let batch: EmailBatch = recalculateBatchCounts({
    ...initialBatch,
    status: 'running'
  })
  if (!options?.skipPersistence) {
    await persistBatchToProject(batch)
  }

  const fromName = account?.senderName || 'CertiFlow'
  const fromEmail = account?.email || batch.sendingAccountEmail || 'noreply@example.com'

  for (let i = 0; i < batch.jobs.length; i++) {
    const job = batch.jobs[i]

    // Never resend already submitted or intentionally skipped jobs
    if (job.status === 'submitted' || job.status === 'skipped') {
      continue
    }

    // Handle pause loop
    while (control.paused && !control.cancelled) {
      if (batch.status !== 'paused') {
        batch = { ...batch, status: 'paused' }
        onProgress({
          batchId: batch.id,
          status: 'paused',
          total: batch.totalRecords,
          submitted: batch.submittedCount,
          failed: batch.failedCount,
          skipped: batch.skippedCount,
          queued: batch.queuedCount
        })
      }
      await sleep(300)
    }

    if (control.cancelled) {
      batch.jobs = batch.jobs.map((j) =>
        j.status === 'queued' || j.status === 'not_started' || j.status === 'processing'
          ? { ...j, status: 'cancelled' }
          : j
      )
      batch = recalculateBatchCounts({ ...batch, status: 'cancelled' })
      if (!options?.skipPersistence) {
        await persistBatchToProject(batch)
      }
      onProgress({
        batchId: batch.id,
        status: 'cancelled',
        total: batch.totalRecords,
        submitted: batch.submittedCount,
        failed: batch.failedCount,
        skipped: batch.skippedCount,
        queued: batch.queuedCount
      })
      activeBatches.delete(batch.id)
      return batch
    }

    // Validate PDF attachment exists before attempting SMTP
    if (!job.certificateFilePath || !fs.existsSync(job.certificateFilePath)) {
      const updatedJob: EmailRecipientJob = {
        ...job,
        status: 'failed',
        attempts: job.attempts + 1,
        lastAttemptAt: new Date().toISOString(),
        error: `Certificate PDF missing at ${job.certificateFilePath || 'unknown path'}`
      }
      batch.jobs[i] = updatedJob
      batch = recalculateBatchCounts(batch)
      onProgress({
        batchId: batch.id,
        status: 'running',
        total: batch.totalRecords,
        submitted: batch.submittedCount,
        failed: batch.failedCount,
        skipped: batch.skippedCount,
        queued: batch.queuedCount,
        currentRecipient: job.recipientEmail,
        lastUpdatedJob: updatedJob
      })
      continue
    }

    // Mark processing
    batch.jobs[i] = { ...job, status: 'processing' }
    let attempt = 0
    let sent = false
    let lastError = ''

    while (attempt <= maxRetries && !sent) {
      attempt++
      try {
        await transporter.sendMail({
          from: `"${fromName}" <${fromEmail}>`,
          to: job.recipientEmail,
          replyTo: account?.replyTo || undefined,
          subject: job.resolvedSubject || 'Your Certificate',
          html: job.resolvedHtml || '<p>Please find your certificate attached.</p>',
          attachments: [
            {
              filename: job.certificateFileName,
              path: job.certificateFilePath,
              contentType: 'application/pdf'
            }
          ]
        })
        sent = true
      } catch (err) {
        const rawMsg = err instanceof Error ? err.message : String(err)
        lastError = formatSmtpError(rawMsg)
        if (!isTemporaryError(rawMsg) || attempt > maxRetries) {
          break
        }
        await sleep(500 * attempt)
      }
    }

    const updatedJob: EmailRecipientJob = {
      ...job,
      status: sent ? 'submitted' : 'failed',
      attempts: job.attempts + attempt,
      lastAttemptAt: new Date().toISOString(),
      error: sent ? undefined : lastError
    }
    batch.jobs[i] = updatedJob
    batch = recalculateBatchCounts({ ...batch, status: 'running' })

    if (!options?.skipPersistence) {
      await persistBatchToProject(batch)
    }

    onProgress({
      batchId: batch.id,
      status: 'running',
      total: batch.totalRecords,
      submitted: batch.submittedCount,
      failed: batch.failedCount,
      skipped: batch.skippedCount,
      queued: batch.queuedCount,
      currentRecipient: job.recipientEmail,
      lastUpdatedJob: updatedJob
    })

    if (delayMs > 0 && i < batch.jobs.length - 1) {
      await sleep(delayMs)
    }
  }

  batch = recalculateBatchCounts({ ...batch, status: 'completed' })
  if (!options?.skipPersistence) {
    await persistBatchToProject(batch)
  }
  onProgress({
    batchId: batch.id,
    status: 'completed',
    total: batch.totalRecords,
    submitted: batch.submittedCount,
    failed: batch.failedCount,
    skipped: batch.skippedCount,
    queued: batch.queuedCount
  })
  activeBatches.delete(batch.id)
  return batch
}

export function pauseEmailBatch(batchId: string): void {
  const ctrl = activeBatches.get(batchId)
  if (ctrl) ctrl.paused = true
}

export function resumeEmailBatch(batchId: string): void {
  const ctrl = activeBatches.get(batchId)
  if (ctrl) ctrl.paused = false
}

export function cancelEmailBatch(batchId: string): void {
  const ctrl = activeBatches.get(batchId)
  if (ctrl) ctrl.cancelled = true
}

export async function retryFailedEmails(
  projectId: string,
  batchId: string,
  jobIds: string[] | undefined,
  onProgress: (progress: EmailQueueProgress) => void
): Promise<EmailBatch> {
  const project = await getProject(projectId)
  if (!project) throw new Error('Project not found')
  const batch = (project.emailBatches || []).find((b) => b.id === batchId)
  if (!batch) throw new Error('Email batch not found')

  const targetSet = jobIds && jobIds.length > 0 ? new Set(jobIds) : null
  const preparedBatch: EmailBatch = {
    ...batch,
    jobs: batch.jobs.map((j) => {
      if (j.status === 'failed' && (!targetSet || targetSet.has(j.id))) {
        return { ...j, status: 'queued', error: undefined }
      }
      return j
    })
  }

  return processEmailBatch(preparedBatch, onProgress)
}
