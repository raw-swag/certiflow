import React, { useState } from 'react'
import {
  FolderOpen,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Mail,
  ChevronDown,
  ChevronUp,
  RefreshCw
} from 'lucide-react'
import type { CertificateProject } from '@shared/types'

interface HistoryPageProps {
  project: CertificateProject
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ project }) => {
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null)
  const emailBatches = project.emailBatches || []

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
      {emailBatches.length > 0 && (
        <div className="space-y-3 pt-4">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Mail className="w-4 h-4 text-sky-600" />
            Email Distribution Batches
          </h2>
          {emailBatches.map((eb) => {
            const isExpanded = expandedBatchId === eb.id
            return (
              <div
                key={eb.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
              >
                <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{eb.batchName}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300 uppercase">
                        {eb.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {new Date(eb.createdAt).toLocaleString()} • {eb.submittedCount} sent •{' '}
                      {eb.failedCount} failed • {eb.skippedCount} skipped • Template:{' '}
                      {eb.emailTemplateName}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.certStudio.openFolder(eb.outputFolder)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
                    >
                      <FolderOpen className="w-3.5 h-3.5" /> Output Folder
                    </button>
                    {eb.failedCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          window.certStudio.retryFailedEmails({
                            projectId: project.id,
                            batchId: eb.id
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-300 text-sky-700 text-xs font-medium"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry Failed
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedBatchId(isExpanded ? null : eb.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium"
                    >
                      {isExpanded ? (
                        <>
                          Hide Details <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          View Details <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-slate-200 dark:border-slate-800 max-h-80 overflow-y-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                        <tr>
                          <th className="px-4 py-2">Recipient</th>
                          <th className="px-4 py-2">Email</th>
                          <th className="px-4 py-2">Certificate</th>
                          <th className="px-4 py-2">Status</th>
                          <th className="px-4 py-2">Attempts</th>
                          <th className="px-4 py-2">Error</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {eb.jobs.map((j) => (
                          <tr key={j.id}>
                            <td className="px-4 py-2 font-medium">{j.recipientName}</td>
                            <td className="px-4 py-2 text-slate-500">{j.recipientEmail || '—'}</td>
                            <td className="px-4 py-2">
                              {j.certificateFilePath ? (
                                <button
                                  type="button"
                                  onClick={() => window.certStudio.openFile(j.certificateFilePath)}
                                  className="text-sky-600 hover:underline font-mono"
                                >
                                  {j.certificateFileName}
                                </button>
                              ) : (
                                j.certificateFileName
                              )}
                            </td>
                            <td className="px-4 py-2 font-medium">{j.status}</td>
                            <td className="px-4 py-2">{j.attempts}</td>
                            <td className="px-4 py-2 text-rose-600">{j.error || ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
