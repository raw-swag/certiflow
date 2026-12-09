import fs from 'fs/promises'
import { existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'
import { PDFDocument } from 'pdf-lib'
import type {
  BatchHistoryEntry,
  BulkGenerationProgress,
  BulkGenerationRequest,
  BulkGenerationResult
} from '@shared/types'
import { getProject, saveProject } from './projectService'
import {
  createBatchRenderContext,
  renderCertificatePdfBytes,
  resolveRecordFieldValues
} from './pdfGeneratorService'

const activeJobs = new Map<string, { cancelled: boolean }>()

export function cancelBulkGeneration(jobId: string): void {
  const job = activeJobs.get(jobId)
  if (job) {
    job.cancelled = true
  }
}

function sanitizeFileName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 120)
}

function resolveFileName(
  pattern: string,
  resolvedValues: Record<string, string>,
  rowIndex: number
): string {
  let out = pattern || '{{name}}_{{certificate_id}}'
  out = out.replace(/\{\{([^}]+)\}\}/g, (_match, key) => {
    const val = resolvedValues[key.trim()]
    return val ? val : `record_${rowIndex + 1}`
  })
  const clean = sanitizeFileName(out)
  return clean ? `${clean}.pdf` : `certificate_${rowIndex + 1}.pdf`
}

function getUniqueFilePath(folder: string, fileName: string): string {
  const base = fileName.replace(/\.pdf$/i, '')
  let candidate = join(folder, `${base}.pdf`)
  let counter = 1
  while (existsSync(candidate)) {
    candidate = join(folder, `${base}_(${counter}).pdf`)
    counter++
  }
  return candidate
}

export async function runBulkGeneration(
  req: BulkGenerationRequest,
  emitProgress: (progress: BulkGenerationProgress) => void
): Promise<BulkGenerationResult> {
  const startTime = Date.now()
  const jobId = randomUUID()
  activeJobs.set(jobId, { cancelled: false })

  const project = await getProject(req.projectId)
  if (!project) {
    activeJobs.delete(jobId)
    throw new Error('Project not found')
  }

  const template =
    project.templates.find((t) => t.id === req.templateId) || project.templates[0]
  if (!template) {
    activeJobs.delete(jobId)
    throw new Error('No template selected in project')
  }

  const outputCfg = { ...project.output, ...(req.outputOverride || {}) }
  const outputFolder = outputCfg.outputFolder
  if (!outputFolder) {
    activeJobs.delete(jobId)
    throw new Error('Output folder is not configured')
  }
  if (!existsSync(outputFolder)) {
    mkdirSync(outputFolder, { recursive: true })
  }

  const recordsToProcess = req.records.filter(
    (r) => r.selected && (outputCfg.includeInvalidRecords || r.errors.length === 0)
  )

  const total = recordsToProcess.length
  let completed = 0
  let failed = 0
  let skipped = 0
  const generatedFiles: string[] = []
  const errors: Array<{ rowIndex: number; recordLabel: string; error: string }> = []
  const combinedDoc = outputCfg.generateCombinedPdf ? await PDFDocument.create() : null

  const counterOffsetBase =
    project.numbering.counterScope === 'project'
      ? Math.max(0, project.numbering.currentCounter - project.numbering.startNumber)
      : 0

  const batchCtx = await createBatchRenderContext(project, template)

  for (let i = 0; i < recordsToProcess.length; i++) {
    const jobState = activeJobs.get(jobId)
    if (jobState?.cancelled) {
      break
    }

    const rec = recordsToProcess[i]
    const resolved = resolveRecordFieldValues(
      project,
      rec.values,
      req.mapping,
      counterOffsetBase + i
    )
    const label =
      resolved[project.fields[0]?.key || 'name'] || `Row ${rec.rowIndex + 1}`

    emitProgress({
      jobId,
      status: 'running',
      total,
      completed,
      failed,
      skipped,
      currentRecord: label,
      percentage: total > 0 ? Math.round(((i + 1) / total) * 100) : 100
    })

    try {
      const fileName = resolveFileName(outputCfg.filenamePattern, resolved, rec.rowIndex)
      let targetPath = join(outputFolder, fileName)

      if (existsSync(targetPath)) {
        if (outputCfg.duplicateHandling === 'skip') {
          skipped++
          continue
        } else if (outputCfg.duplicateHandling === 'rename') {
          targetPath = getUniqueFilePath(outputFolder, fileName)
        } else if (outputCfg.duplicateHandling === 'cancel') {
          const job = activeJobs.get(jobId)
          if (job) job.cancelled = true
          break
        }
        // 'overwrite' proceeds to write targetPath
      }

      const pdfBytes = await renderCertificatePdfBytes(project, template, resolved, batchCtx)
      await fs.writeFile(targetPath, pdfBytes)
      generatedFiles.push(targetPath)

      if (combinedDoc) {
        const singleDoc = await PDFDocument.load(pdfBytes)
        const copiedPages = await combinedDoc.copyPages(singleDoc, singleDoc.getPageIndices())
        copiedPages.forEach((p) => combinedDoc.addPage(p))
      }

      completed++
    } catch (err) {
      failed++
      errors.push({
        rowIndex: rec.rowIndex,
        recordLabel: label,
        error: err instanceof Error ? err.message : 'Generation error'
      })
    }

    // Yield to event loop every 5 records so UI remains responsive
    if (i % 5 === 4) {
      await new Promise((resolve) => setImmediate(resolve))
    }
  }

  const wasCancelled = activeJobs.get(jobId)?.cancelled === true
  activeJobs.delete(jobId)

  let combinedPdfPath: string | undefined
  if (combinedDoc && combinedDoc.getPageCount() > 0 && !wasCancelled) {
    combinedPdfPath = join(
      outputFolder,
      `${sanitizeFileName(project.name)}_Combined_${Date.now()}.pdf`
    )
    const combinedBytes = await combinedDoc.save()
    await fs.writeFile(combinedPdfPath, combinedBytes)
  }

  const batch: BatchHistoryEntry = {
    id: jobId,
    createdAt: new Date().toISOString(),
    templateId: template.id,
    templateName: template.name,
    sourceType: req.sourceType,
    totalRecords: total,
    successCount: completed,
    failedCount: failed,
    skippedCount: skipped,
    outputFolder,
    durationMs: Date.now() - startTime,
    combinedPdfPath,
    errors
  }

  project.batches = [batch, ...(project.batches || [])].slice(0, 100)
  if (project.numbering.counterScope === 'project') {
    project.numbering.currentCounter =
      project.numbering.startNumber + counterOffsetBase + completed
  }
  await saveProject(project)

  emitProgress({
    jobId,
    status: wasCancelled ? 'cancelled' : 'completed',
    total,
    completed,
    failed,
    skipped,
    currentRecord: '',
    percentage: 100
  })

  return {
    success: !wasCancelled,
    cancelled: wasCancelled,
    batch,
    generatedFiles,
    combinedPdfPath
  }
}
