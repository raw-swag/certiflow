import React, { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  Mail,
  CheckCircle2,
  AlertCircle,
  Send,
  Pause,
  Play,
  XCircle,
  RefreshCw,
  Plus,
  Copy,
  Trash2,
  Monitor,
  Smartphone,
  Sparkles,
  Paperclip,
  ShieldCheck,
  Code2
} from 'lucide-react'
import type {
  AppSettings,
  CertificateProject,
  DataRecord,
  EmailBatch,
  EmailQueueProgress,
  EmailRecipientJob,
  EmailTemplate
} from '@shared/types'
import {
  PREDEFINED_EMAIL_VARIABLES,
  buildFullEmailHtml,
  createDefaultEmailTemplate,
  detectEmailAndNameColumns,
  resolveVariables,
  validateEmailSyntax
} from '@shared/emailUtils'

interface EmailAutomationPageProps {
  project: CertificateProject
  settings: AppSettings
  records: DataRecord[]
  columns: string[]
  mapping: Record<string, string>
  onSaveProject: (updated: CertificateProject) => Promise<void>
  onReloadSettings: () => Promise<void>
}

type EmailTab = 'account' | 'designer' | 'send'

export const EmailAutomationPage: React.FC<EmailAutomationPageProps> = ({
  project,
  settings,
  records,
  columns,
  mapping,
  onSaveProject,
  onReloadSettings
}) => {
  const [tab, setTab] = useState<EmailTab>('designer')

  // Account state
  const account = settings.emailAccount
  const [emailAddr, setEmailAddr] = useState(account?.email || '')
  const [host, setHost] = useState(account?.host || 'smtp.gmail.com')
  const [port, setPort] = useState(account?.port || 465)
  const [secure, setSecure] = useState(account?.secure ?? true)
  const username = account?.username || ''
  const [password, setPassword] = useState('')
  const [senderName, setSenderName] = useState(account?.senderName || '')
  const [replyTo, setReplyTo] = useState(account?.replyTo || '')
  const [testingConn, setTestingConn] = useState(false)
  const [testRecipient, setTestRecipient] = useState(account?.email || '')
  const [sendingTest, setSendingTest] = useState(false)

  // Email Templates state
  const templates = useMemo(() => {
    if (project.emailTemplates && project.emailTemplates.length > 0) {
      return project.emailTemplates
    }
    return [createDefaultEmailTemplate()]
  }, [project.emailTemplates])

  const [selectedTplId, setSelectedTplId] = useState<string>(
    project.defaultEmailTemplateId || templates[0].id
  )
  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTplId) || templates[0],
    [templates, selectedTplId]
  )

  const [draftTpl, setDraftTpl] = useState<EmailTemplate>(activeTemplate)
  const [htmlMode, setHtmlMode] = useState(false)
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')
  const [previewRecordIdx, setPreviewRecordIdx] = useState(0)

  useEffect(() => {
    setDraftTpl(activeTemplate)
  }, [activeTemplate.id])

  // Column detection for Name & Email
  const detected = useMemo(() => detectEmailAndNameColumns(columns), [columns])
  const [nameCol, setNameCol] = useState(
    project.emailColumnMapping?.nameColumn || detected.nameColumn || ''
  )
  const [emailCol, setEmailCol] = useState(
    project.emailColumnMapping?.emailColumn || detected.emailColumn || ''
  )

  useEffect(() => {
    if (!nameCol && detected.nameColumn) setNameCol(detected.nameColumn)
    if (!emailCol && detected.emailColumn) setEmailCol(detected.emailColumn)
  }, [detected])

  // Active batch & queue state
  const [activeBatch, setActiveBatch] = useState<EmailBatch | null>(
    project.emailBatches?.[0] || null
  )
  const [showConfirmModal, setShowConfirmModal] = useState(false)

  useEffect(() => {
    const unsub = window.certStudio.onEmailProgress((progress: EmailQueueProgress) => {
      setActiveBatch((prev) => {
        if (!prev || prev.id !== progress.batchId) return prev
        const updatedJobs = progress.lastUpdatedJob
          ? prev.jobs.map((j) =>
              j.id === progress.lastUpdatedJob!.id ? progress.lastUpdatedJob! : j
            )
          : prev.jobs
        return {
          ...prev,
          status: progress.status,
          submittedCount: progress.submitted,
          failedCount: progress.failed,
          skippedCount: progress.skipped,
          queuedCount: progress.queued,
          jobs: updatedJobs
        }
      })
    })
    return unsub
  }, [])

  // Available variables = predefined + imported spreadsheet columns
  const availableVariables = useMemo(() => {
    const map = new Map<string, string>()
    for (const v of PREDEFINED_EMAIL_VARIABLES) {
      map.set(v.key, v.label)
    }
    for (const col of columns) {
      const normalized = col.trim().toLowerCase().replace(/\s+/g, '_')
      if (!map.has(normalized)) {
        map.set(normalized, col)
      }
    }
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }))
  }, [columns])

  // Build variable map for a given DataRecord
  const getVariablesForRecord = (rec?: DataRecord): Record<string, string> => {
    const vars: Record<string, string> = {
      organization_name: draftTpl.organizationName || '',
      sender_name: draftTpl.senderName || '',
      date: new Date().toLocaleDateString()
    }
    if (!rec) return vars
    for (const [k, v] of Object.entries(rec.values)) {
      vars[k] = v
      vars[k.trim().toLowerCase().replace(/\s+/g, '_')] = v
    }
    if (nameCol && rec.values[nameCol]) vars.name = rec.values[nameCol]
    if (emailCol && rec.values[emailCol]) vars.email = rec.values[emailCol]
    return vars
  }

  const previewRecord = records[previewRecordIdx]
  const previewVars = useMemo(
    () => getVariablesForRecord(previewRecord),
    [previewRecord, draftTpl, nameCol, emailCol]
  )
  const previewSubject = useMemo(
    () => resolveVariables(draftTpl.subject, previewVars, false),
    [draftTpl.subject, previewVars]
  )
  const previewHtml = useMemo(
    () => buildFullEmailHtml(draftTpl, previewVars),
    [draftTpl, previewVars]
  )

  // Validation summary for Send tab
  const validationSummary = useMemo(() => {
    const seenEmails = new Set<string>()
    let valid = 0
    let missingEmail = 0
    let invalidEmail = 0
    let duplicateEmail = 0

    for (const rec of records) {
      if (!rec.selected) continue
      const rawEmail = (emailCol ? rec.values[emailCol] : rec.values.email || '').trim()
      if (!rawEmail) {
        missingEmail++
      } else if (!validateEmailSyntax(rawEmail)) {
        invalidEmail++
      } else if (seenEmails.has(rawEmail.toLowerCase())) {
        duplicateEmail++
      } else {
        seenEmails.add(rawEmail.toLowerCase())
        valid++
      }
    }
    return { total: records.filter((r) => r.selected).length, valid, missingEmail, invalidEmail, duplicateEmail }
  }, [records, emailCol])

  // Handlers
  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!emailAddr.trim()) {
      toast.error('Please enter your Gmail address')
      return
    }
    await window.certStudio.saveEmailAccount({
      email: emailAddr,
      host,
      port,
      secure,
      username: username || emailAddr,
      password: password || undefined,
      senderName: senderName || emailAddr,
      replyTo
    })
    setPassword('')
    await onReloadSettings()
    toast.success('Gmail SMTP configuration saved securely')
  }

  const handleTestConnection = async () => {
    setTestingConn(true)
    const res = await window.certStudio.testEmailConnection()
    setTestingConn(false)
    if (res.success) {
      await onReloadSettings()
      toast.success('SMTP connection verified!')
    } else {
      toast.error(res.error || 'Connection failed')
    }
  }

  const handleSendTestEmail = async () => {
    if (!testRecipient.trim() || !validateEmailSyntax(testRecipient)) {
      toast.error('Enter a valid test recipient email address')
      return
    }
    setSendingTest(true)
    const res = await window.certStudio.sendTestEmail({
      toEmail: testRecipient.trim(),
      subject: `[Test] ${previewSubject}`,
      html: previewHtml,
      senderName: draftTpl.senderName || account?.senderName,
      replyTo: draftTpl.replyTo || account?.replyTo
    })
    setSendingTest(false)
    if (res.success) {
      toast.success(`Test email sent to ${testRecipient}`)
    } else {
      toast.error(res.error || 'Failed to send test email')
    }
  }

  const handleDisconnect = async () => {
    await window.certStudio.disconnectEmailAccount()
    await onReloadSettings()
    toast.success('Gmail account disconnected')
  }

  const handleSaveTemplate = async () => {
    const now = new Date().toISOString()
    const updatedTpl = { ...draftTpl, updatedAt: now }
    const existing = project.emailTemplates || []
    const idx = existing.findIndex((t) => t.id === updatedTpl.id)
    const nextTemplates =
      idx >= 0 ? existing.map((t, i) => (i === idx ? updatedTpl : t)) : [...existing, updatedTpl]

    await onSaveProject({
      ...project,
      emailTemplates: nextTemplates,
      defaultEmailTemplateId: updatedTpl.id,
      emailColumnMapping: { nameColumn: nameCol, emailColumn: emailCol }
    })
    toast.success('Email template saved')
  }

  const handleNewTemplate = async () => {
    const fresh = createDefaultEmailTemplate()
    fresh.name = `Template ${(project.emailTemplates?.length || 0) + 1}`
    const next = [...templates, fresh]
    await onSaveProject({ ...project, emailTemplates: next, defaultEmailTemplateId: fresh.id })
    setSelectedTplId(fresh.id)
    toast.success('New email template created')
  }

  const handleDuplicateTemplate = async () => {
    const now = new Date().toISOString()
    const copy: EmailTemplate = {
      ...draftTpl,
      id: `email-tpl-${Date.now()}`,
      name: `${draftTpl.name} (Copy)`,
      createdAt: now,
      updatedAt: now
    }
    const next = [...templates, copy]
    await onSaveProject({ ...project, emailTemplates: next, defaultEmailTemplateId: copy.id })
    setSelectedTplId(copy.id)
    toast.success('Template duplicated')
  }

  const handleDeleteTemplate = async () => {
    if (templates.length <= 1) {
      toast.error('At least one email template is required')
      return
    }
    const next = templates.filter((t) => t.id !== draftTpl.id)
    await onSaveProject({
      ...project,
      emailTemplates: next,
      defaultEmailTemplateId: next[0].id
    })
    setSelectedTplId(next[0].id)
    toast.success('Template deleted')
  }

  const insertVariableIntoBody = (key: string) => {
    setDraftTpl((prev) => ({
      ...prev,
      bodyHtml: `${prev.bodyHtml} {{${key}}}`
    }))
  }

  const insertVariableIntoSubject = (key: string) => {
    setDraftTpl((prev) => ({
      ...prev,
      subject: `${prev.subject} {{${key}}}`
    }))
  }

  const handlePrepareAndStartBatch = async () => {
    setShowConfirmModal(false)
    if (!account?.connected) {
      toast.error('Please connect your Gmail account first')
      setTab('account')
      return
    }

    const templateId = project.defaultTemplateId || project.templates[0]?.id
    if (!templateId) {
      toast.error('Please add a certificate template first')
      return
    }

    const selectedRecords = records.filter((r) => r.selected)
    if (selectedRecords.length === 0) {
      toast.error('No records selected. Import data in Data & Mapping first.')
      return
    }

    toast.loading('Generating personalized PDFs...', { id: 'email-gen' })
    const genResult = await window.certStudio.startBulkGeneration({
      projectId: project.id,
      templateId,
      records: selectedRecords,
      mapping,
      sourceType: 'excel'
    })
    toast.dismiss('email-gen')

    if (!genResult.success) {
      toast.error(genResult.error || 'Certificate generation failed')
      return
    }

    const seenEmails = new Set<string>()
    const jobs: EmailRecipientJob[] = selectedRecords.map((rec, idx) => {
      const rName = (nameCol ? rec.values[nameCol] : rec.values.name || `Recipient ${rec.rowIndex}`).trim()
      const rEmail = (emailCol ? rec.values[emailCol] : rec.values.email || '').trim()
      const vars = getVariablesForRecord(rec)
      const certPath = genResult.generatedFiles[idx] || ''
      const certFileName = certPath ? certPath.split(/[\\/]/).pop() || `${rName}.pdf` : `${rName}.pdf`

      let status: EmailRecipientJob['status'] = 'queued'
      let error: string | undefined
      if (!rEmail) {
        status = 'skipped'
        error = 'Missing email address'
      } else if (!validateEmailSyntax(rEmail)) {
        status = 'skipped'
        error = 'Invalid email syntax'
      } else if (seenEmails.has(rEmail.toLowerCase())) {
        status = 'skipped'
        error = 'Duplicate email address'
      } else {
        seenEmails.add(rEmail.toLowerCase())
      }

      return {
        id: `job-${Date.now()}-${idx}`,
        rowIndex: rec.rowIndex,
        recipientName: rName,
        recipientEmail: rEmail,
        certificateFilePath: certPath,
        certificateFileName: certFileName,
        status,
        attempts: 0,
        resolvedSubject: resolveVariables(draftTpl.subject, vars, false),
        resolvedHtml: buildFullEmailHtml(draftTpl, vars),
        error
      }
    })

    const certTpl = project.templates.find((t) => t.id === templateId)
    const batch: EmailBatch = {
      id: `ebatch-${Date.now()}`,
      batchName: `${project.name} — ${new Date().toLocaleDateString()}`,
      projectId: project.id,
      createdAt: new Date().toISOString(),
      certificateTemplateId: templateId,
      certificateTemplateName: certTpl?.name || 'Certificate Template',
      emailTemplateId: draftTpl.id,
      emailTemplateName: draftTpl.name,
      sendingAccountEmail: account.email,
      totalRecords: jobs.length,
      generatedCertificatesCount: genResult.generatedFiles.length,
      queuedCount: jobs.filter((j) => j.status === 'queued').length,
      submittedCount: 0,
      failedCount: 0,
      skippedCount: jobs.filter((j) => j.status === 'skipped').length,
      status: 'running',
      outputFolder: project.output.outputFolder,
      jobs
    }

    setActiveBatch(batch)
    const finalBatch = await window.certStudio.startEmailBatch(batch)
    setActiveBatch(finalBatch)
    toast.success(
      `Email batch finished: ${finalBatch.submittedCount} sent, ${finalBatch.failedCount} failed`
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Mail className="w-6 h-6 text-sky-600" />
            Email Automation
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Personalize, preview, and deliver certificates directly via your Gmail SMTP account.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          {(
            [
              { id: 'account', label: '1. Gmail Account' },
              { id: 'designer', label: '2. Email Designer & Preview' },
              { id: 'send', label: '3. Send & Queue' }
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: GMAIL ACCOUNT */}
      {tab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveAccount}
            className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Gmail SMTP Configuration</h2>
              {account?.connected ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                  <AlertCircle className="w-3.5 h-3.5" /> Not Connected
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Gmail Address
                </label>
                <input
                  type="email"
                  required
                  value={emailAddr}
                  onChange={(e) => setEmailAddr(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Gmail App Password {account?.hasPassword ? '(Saved — leave blank to keep)' : ''}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="16-character App Password"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Sender Display Name
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Event Coordinator"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Reply-To Address (Optional)
                </label>
                <input
                  type="email"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.target.value)}
                  placeholder="support@yourdomain.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">SMTP Host</label>
                <input
                  type="text"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-500 mb-1">Port</label>
                  <input
                    type="number"
                    value={port}
                    onChange={(e) => setPort(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 pb-2 text-sm">
                  <input
                    type="checkbox"
                    checked={secure}
                    onChange={(e) => setSecure(e.target.checked)}
                  />
                  SSL/TLS
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
              >
                Save Credentials
              </button>
              <button
                type="button"
                disabled={testingConn}
                onClick={handleTestConnection}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {testingConn ? 'Testing...' : 'Test Connection'}
              </button>
              {account?.connected && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="px-4 py-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-sm font-medium"
                >
                  Disconnect
                </button>
              )}
            </div>
          </form>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              Security &amp; Test Email
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Your Gmail App Password is encrypted locally using your OS credential store and is
              never exposed to the UI or logs.
            </p>
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-medium text-slate-500">
                Send a Test Email
              </label>
              <input
                type="email"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder="recipient@example.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <button
                type="button"
                disabled={sendingTest || !account?.connected}
                onClick={handleSendTestEmail}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-medium disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                {sendingTest ? 'Sending...' : 'Send Test Email'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EMAIL DESIGNER & LIVE PREVIEW */}
      {tab === 'designer' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Composer */}
          <div className="xl:col-span-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <select
                  value={draftTpl.id}
                  onChange={(e) => setSelectedTplId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleNewTemplate}
                  title="New Template"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateTemplate}
                  title="Duplicate Template"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleDeleteTemplate}
                  title="Delete Template"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
              >
                Save Template
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Template Name
                </label>
                <input
                  type="text"
                  value={draftTpl.name}
                  onChange={(e) => setDraftTpl({ ...draftTpl, name: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={draftTpl.organizationName}
                  onChange={(e) => setDraftTpl({ ...draftTpl, organizationName: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-500">Email Subject</label>
                <div className="flex flex-wrap gap-1">
                  {availableVariables.slice(0, 4).map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => insertVariableIntoSubject(v.key)}
                      className="text-[11px] px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300 hover:bg-sky-100"
                    >
                      + {`{{${v.key}}}`}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={draftTpl.subject}
                onChange={(e) => setDraftTpl({ ...draftTpl, subject: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-500">
                  Email Body {htmlMode ? '(HTML Mode)' : ''}
                </label>
                <button
                  type="button"
                  onClick={() => setHtmlMode((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  {htmlMode ? 'Standard Editor' : 'HTML Mode'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-2">
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Variables:
                </span>
                {availableVariables.map((v) => (
                  <button
                    key={v.key}
                    type="button"
                    onClick={() => insertVariableIntoBody(v.key)}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-sky-100 hover:text-sky-700"
                  >
                    {`{{${v.key}}}`}
                  </button>
                ))}
              </div>
              <textarea
                rows={7}
                value={draftTpl.bodyHtml}
                onChange={(e) => setDraftTpl({ ...draftTpl, bodyHtml: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Sender Name</label>
                <input
                  type="text"
                  value={draftTpl.senderName}
                  onChange={(e) => setDraftTpl({ ...draftTpl, senderName: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Signature (HTML supported)
                </label>
                <input
                  type="text"
                  value={draftTpl.signatureHtml}
                  onChange={(e) => setDraftTpl({ ...draftTpl, signatureHtml: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 pt-1">
              <input
                type="checkbox"
                checked={draftTpl.includeCertiFlowBranding}
                onChange={(e) =>
                  setDraftTpl({ ...draftTpl, includeCertiFlowBranding: e.target.checked })
                }
              />
              Include subtle CertiFlow attribution at the bottom of the email
            </label>
          </div>

          {/* Right: Live Preview */}
          <div className="xl:col-span-6 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="text-sm font-semibold">Live Email Preview</div>
              <div className="flex items-center gap-2">
                {records.length > 0 && (
                  <select
                    value={previewRecordIdx}
                    onChange={(e) => setPreviewRecordIdx(Number(e.target.value))}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    {records.slice(0, 50).map((r, i) => (
                      <option key={r.id} value={i}>
                        Row {r.rowIndex}: {(nameCol && r.values[nameCol]) || r.values.name || 'Record'}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewMode('desktop')}
                  className={`p-1.5 rounded-lg ${
                    previewMode === 'desktop' ? 'bg-sky-100 text-sky-700' : 'text-slate-400'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className={`p-1.5 rounded-lg ${
                    previewMode === 'mobile' ? 'bg-sky-100 text-sky-700' : 'text-slate-400'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="text-xs space-y-1 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg">
              <div>
                <span className="text-slate-400">Subject:</span>{' '}
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {previewSubject}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-500">
                <Paperclip className="w-3.5 h-3.5" />
                <span>
                  Attachment:{' '}
                  {previewVars.name ? `${previewVars.name}_Certificate.pdf` : 'Certificate.pdf'}
                </span>
              </div>
            </div>

            <div className="flex-1 flex justify-center bg-slate-100 dark:bg-slate-950 rounded-lg p-3 overflow-auto">
              <iframe
                title="Email Preview"
                sandbox=""
                srcDoc={previewHtml}
                className={`bg-white rounded-lg border border-slate-200 transition-all ${
                  previewMode === 'mobile' ? 'w-[375px] h-[520px]' : 'w-full h-[520px]'
                }`}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SEND & QUEUE */}
      {tab === 'send' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Selected Participants</div>
              <div className="text-2xl font-bold mt-1">{validationSummary.total}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Valid Emails</div>
              <div className="text-2xl font-bold text-emerald-600 mt-1">
                {validationSummary.valid}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Missing / Invalid</div>
              <div className="text-2xl font-bold text-amber-600 mt-1">
                {validationSummary.missingEmail + validationSummary.invalidEmail}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500">Duplicates Skipped</div>
              <div className="text-2xl font-bold text-slate-500 mt-1">
                {validationSummary.duplicateEmail}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Name Column</label>
                <select
                  value={nameCol}
                  onChange={(e) => setNameCol(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">-- Select --</option>
                  {columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Email Column</label>
                <select
                  value={emailCol}
                  onChange={(e) => setEmailCol(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="">-- Select --</option>
                  {columns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {activeBatch?.status === 'running' && (
                <>
                  <button
                    type="button"
                    onClick={() => window.certStudio.pauseEmailBatch(activeBatch.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 text-amber-700 text-sm font-medium"
                  >
                    <Pause className="w-4 h-4" /> Pause
                  </button>
                  <button
                    type="button"
                    onClick={() => window.certStudio.cancelEmailBatch(activeBatch.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 text-sm font-medium"
                  >
                    <XCircle className="w-4 h-4" /> Cancel
                  </button>
                </>
              )}
              {activeBatch?.status === 'paused' && (
                <button
                  type="button"
                  onClick={() => window.certStudio.resumeEmailBatch(activeBatch.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
                >
                  <Play className="w-4 h-4" /> Resume
                </button>
              )}
              {activeBatch && activeBatch.failedCount > 0 && activeBatch.status !== 'running' && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await window.certStudio.retryFailedEmails({
                      projectId: project.id,
                      batchId: activeBatch.id
                    })
                    setActiveBatch(res)
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-300 text-sky-700 text-sm font-medium"
                >
                  <RefreshCw className="w-4 h-4" /> Retry Failed ({activeBatch.failedCount})
                </button>
              )}
              <button
                type="button"
                disabled={validationSummary.valid === 0 || activeBatch?.status === 'running'}
                onClick={() => setShowConfirmModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                Generate &amp; Send Emails
              </button>
            </div>
          </div>

          {showConfirmModal && (
            <div className="bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm">
                <div className="font-semibold text-slate-900 dark:text-white">
                  Confirm Bulk Email Delivery
                </div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                  Ready to generate {validationSummary.total} certificates and send{' '}
                  <strong>{validationSummary.valid}</strong> personalized emails via{' '}
                  <strong>{account?.email || 'Not connected'}</strong> using template{' '}
                  <strong>{draftTpl.name}</strong>.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePrepareAndStartBatch}
                  className="px-4 py-1.5 rounded-lg bg-sky-600 text-white text-sm font-medium"
                >
                  Confirm &amp; Start
                </button>
              </div>
            </div>
          )}

          {activeBatch && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-sm">
                <span className="font-semibold">
                  Queue Status: <span className="uppercase text-sky-600">{activeBatch.status}</span>
                </span>
                <span className="text-slate-500">
                  Sent: {activeBatch.submittedCount} | Failed: {activeBatch.failedCount} | Skipped:{' '}
                  {activeBatch.skippedCount}
                </span>
              </div>
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Recipient</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Attachment</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeBatch.jobs.map((job) => (
                      <tr key={job.id}>
                        <td className="px-4 py-2.5 font-medium">{job.recipientName}</td>
                        <td className="px-4 py-2.5 text-slate-500">{job.recipientEmail || '—'}</td>
                        <td className="px-4 py-2.5 text-xs font-mono text-slate-500">
                          {job.certificateFileName}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              job.status === 'submitted'
                                ? 'bg-emerald-50 text-emerald-700'
                                : job.status === 'failed'
                                  ? 'bg-rose-50 text-rose-700'
                                  : job.status === 'processing'
                                    ? 'bg-sky-50 text-sky-700'
                                    : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {job.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-rose-600">{job.error || ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
