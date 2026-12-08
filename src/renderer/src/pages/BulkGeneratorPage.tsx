import React, { useEffect, useState } from 'react'
import {
  Zap,
  FolderOpen,
  Eye,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  FileText,
  Square
} from 'lucide-react'
import toast from 'react-hot-toast'
import type {
  BulkGenerationProgress,
  BulkGenerationResult,
  CertificateProject,
  DataRecord,
  DuplicateHandling
} from '@shared/types'
import { formatSerialNumber } from '@shared/defaults'

interface BulkGeneratorPageProps {
  project: CertificateProject
  records: DataRecord[]
  mapping: Record<string, string>
  sourceType: 'excel' | 'csv' | 'paste-list' | 'paste-structured'
  onSaveProject: (updated: CertificateProject) => Promise<void>
  onProjectReload: (projectId: string) => Promise<void>
  onViewHistory: () => void
}

export const BulkGeneratorPage: React.FC<BulkGeneratorPageProps> = ({
  project,
  records,
  mapping,
  sourceType,
  onSaveProject,
  onProjectReload,
  onViewHistory
}) => {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    project.defaultTemplateId || project.templates[0]?.id || ''
  )
  const [previewIdx, setPreviewIdx] = useState(0)
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [progress, setProgress] = useState<BulkGenerationProgress | null>(null)
  const [result, setResult] = useState<BulkGenerationResult | null>(null)

  useEffect(() => {
    const unsub = window.certStudio.onBulkProgress((p) => {
      setProgress(p)
    })
    return unsub
  }, [])

  const eligibleRecords = records.filter(
    (r) => r.selected && (project.output.includeInvalidRecords || r.errors.length === 0)
  )

  const handlePickOutputFolder = async () => {
    const folder = await window.certStudio.pickOutputFolder()
    if (!folder) return
    await onSaveProject({
      ...project,
      output: { ...project.output, outputFolder: folder }
    })
  }

  const handlePreviewRecord = async (idx: number) => {
    if (!selectedTemplateId) {
      toast.error('Please upload/select a template first')
      return
    }
    const rec = records[idx]
    if (!rec) return
    setPreviewIdx(idx)
    const res = await window.certStudio.generatePreviewPdf({
      projectId: project.id,
      templateId: selectedTemplateId,
      recordValues: rec.values,
      mapping,
      rowIndex: idx
    })
    if (res.success && res.pdfBase64) {
      setPreviewPdfUrl(`data:application/pdf;base64,${res.pdfBase64}`)
    } else {
      toast.error(res.error || 'Preview failed')
    }
  }

  const handleStartGeneration = async () => {
    if (!selectedTemplateId) {
      toast.error('No template selected')
      return
    }
    if (eligibleRecords.length === 0) {
      toast.error('No valid records to generate')
      return
    }

    setIsGenerating(true)
    setResult(null)
    setProgress({
      jobId: '',
      status: 'running',
      total: eligibleRecords.length,
      completed: 0,
      failed: 0,
      skipped: 0,
      currentRecord: 'Starting...',
      percentage: 0
    })

    try {
      const res = await window.certStudio.startBulkGeneration({
        projectId: project.id,
        templateId: selectedTemplateId,
        records,
        mapping,
        sourceType
      })
      setResult(res)
      await onProjectReload(project.id)
      if (res.cancelled) {
        toast('Generation cancelled')
      } else {
        toast.success(`Generated ${res.batch.successCount} certificates!`)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk generation failed')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleCancel = async () => {
    if (progress?.jobId) {
      await window.certStudio.cancelBulkGeneration(progress.jobId)
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Bulk Certificate Generator</h1>
          <p className="text-sm text-slate-500">
            Configure numbering, output folder, preview records, and generate PDFs in bulk.
          </p>
        </div>

        <button
          type="button"
          disabled={isGenerating || eligibleRecords.length === 0 || !selectedTemplateId}
          onClick={handleStartGeneration}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm"
        >
          <Zap className="w-4 h-4" />
          Generate All Certificates ({eligibleRecords.length})
        </button>
      </div>

      {/* Progress Banner */}
      {isGenerating && progress && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-sky-300 dark:border-sky-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">
              Generating: <span className="text-sky-600">{progress.currentRecord}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-mono font-semibold">{progress.percentage}%</span>
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
              >
                <Square className="w-3 h-3" /> Cancel
              </button>
            </div>
          </div>
          <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-600 transition-all duration-150"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
          <div className="flex gap-6 text-xs text-slate-500">
            <span>Total: {progress.total}</span>
            <span className="text-emerald-600">Completed: {progress.completed}</span>
            <span className="text-amber-600">Skipped: {progress.skipped}</span>
            <span className="text-red-600">Failed: {progress.failed}</span>
          </div>
        </div>
      )}

      {/* Result Banner */}
      {result && !isGenerating && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-emerald-300 dark:border-emerald-800 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {result.cancelled ? (
              <XCircle className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
            )}
            <div>
              <h3 className="font-semibold text-base">
                {result.cancelled ? 'Generation Cancelled' : 'Batch Generation Complete'}
              </h3>
              <p className="text-sm text-slate-500 mt-0.5">
                {result.batch.successCount} generated, {result.batch.skippedCount} skipped,{' '}
                {result.batch.failedCount} failed in{' '}
                {(result.batch.durationMs / 1000).toFixed(1)}s
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.certStudio.openFolder(result.batch.outputFolder)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-medium"
            >
              <FolderOpen className="w-4 h-4" /> Open Output Folder
            </button>
            {result.combinedPdfPath && (
              <button
                type="button"
                onClick={() => window.certStudio.openFile(result.combinedPdfPath!)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
              >
                <FileText className="w-4 h-4" /> Open Combined PDF
              </button>
            )}
            <button
              type="button"
              onClick={onViewHistory}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
            >
              View Batch History
            </button>
          </div>
        </div>
      )}

      {/* Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Output Settings */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Output & File Settings
          </h2>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Template</label>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              {project.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Output Folder
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={project.output.outputFolder}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handlePickOutputFolder}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Browse
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Filename Pattern
              </label>
              <input
                type="text"
                value={project.output.filenamePattern}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    output: { ...project.output, filenamePattern: e.target.value }
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Duplicate Filenames
              </label>
              <select
                value={project.output.duplicateHandling}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    output: {
                      ...project.output,
                      duplicateHandling: e.target.value as DuplicateHandling
                    }
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="rename">Auto-rename (recommended)</option>
                <option value="skip">Skip existing</option>
                <option value="overwrite">Overwrite existing</option>
                <option value="cancel">Cancel batch</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={project.output.generateCombinedPdf}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    output: { ...project.output, generateCombinedPdf: e.target.checked }
                  })
                }
              />
              Also generate a single combined PDF with all certificates
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={project.output.includeInvalidRecords}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    output: { ...project.output, includeInvalidRecords: e.target.checked }
                  })
                }
              />
              Include records with missing-field warnings
            </label>
          </div>
        </div>

        {/* Serial Numbering */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Certificate ID & Serial Numbering
            </h2>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
              Preview: {formatSerialNumber(project.numbering, 0)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Prefix</label>
              <input
                type="text"
                value={project.numbering.prefix}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    numbering: { ...project.numbering, prefix: e.target.value }
                  })
                }
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Year</label>
              <input
                type="text"
                value={project.numbering.year}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    numbering: { ...project.numbering, year: e.target.value }
                  })
                }
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Separator</label>
              <input
                type="text"
                value={project.numbering.separator}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    numbering: { ...project.numbering, separator: e.target.value }
                  })
                }
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Start Number</label>
              <input
                type="number"
                min={1}
                value={project.numbering.startNumber}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    numbering: { ...project.numbering, startNumber: Number(e.target.value) }
                  })
                }
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Digits</label>
              <input
                type="number"
                min={1}
                max={8}
                value={project.numbering.digits}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    numbering: { ...project.numbering, digits: Number(e.target.value) }
                  })
                }
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Counter Scope</label>
              <select
                value={project.numbering.counterScope}
                onChange={(e) =>
                  void onSaveProject({
                    ...project,
                    numbering: {
                      ...project.numbering,
                      counterScope: e.target.value as 'batch' | 'project'
                    }
                  })
                }
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="project">Continue across batches</option>
                <option value="batch">Restart each batch</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Live Record Preview */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Live Record Preview
          </h2>
          {records.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={previewIdx <= 0}
                onClick={() => handlePreviewRecord(previewIdx - 1)}
                className="p-1.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-medium">
                Record {previewIdx + 1} of {records.length}
              </span>
              <button
                type="button"
                disabled={previewIdx >= records.length - 1}
                onClick={() => handlePreviewRecord(previewIdx + 1)}
                className="p-1.5 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handlePreviewRecord(previewIdx)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium"
              >
                <Eye className="w-3.5 h-3.5" /> Render Preview
              </button>
            </div>
          )}
        </div>

        {previewPdfUrl ? (
          <iframe
            src={previewPdfUrl}
            className="w-full h-[460px] rounded-lg border border-slate-200 dark:border-slate-800"
            title="Live Certificate Preview"
          />
        ) : (
          <div className="h-48 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-sm text-slate-500">
            Click &quot;Render Preview&quot; to inspect the exact generated PDF for any record.
          </div>
        )}
      </div>
    </div>
  )
}
