import React from 'react'
import { FolderOpen, FileText, CheckCircle2, AlertTriangle } from 'lucide-react'
import type { CertificateProject } from '@shared/types'

interface HistoryPageProps {
  project: CertificateProject
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ project }) => {
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold">Batch History — {project.name}</h1>
        <p className="text-sm text-slate-500">
          Review previous certificate generation batches, outputs, and any errors.
        </p>
      </div>

      {project.batches.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500">
          No batches generated for this project yet.
        </div>
      ) : (
        <div className="space-y-3">
          {project.batches.map((b) => (
            <div
              key={b.id}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {b.failedCount === 0 ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  )}
                  <span className="font-semibold text-sm">{b.templateName}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 uppercase">
                    {b.sourceType}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  {new Date(b.createdAt).toLocaleString()} • {b.successCount} generated •{' '}
                  {b.skippedCount} skipped • {b.failedCount} failed •{' '}
                  {(b.durationMs / 1000).toFixed(1)}s
                </div>
                <div className="text-[11px] font-mono text-slate-400 truncate max-w-xl">
                  {b.outputFolder}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.certStudio.openFolder(b.outputFolder)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <FolderOpen className="w-3.5 h-3.5" /> Open Folder
                </button>
                {b.combinedPdfPath && (
                  <button
                    type="button"
                    onClick={() => window.certStudio.openFile(b.combinedPdfPath!)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FileText className="w-3.5 h-3.5" /> Combined PDF
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
