import React from 'react'
import { FolderPlus, FolderOpen, Award, Layers, History, Upload } from 'lucide-react'
import type { CertificateProject } from '@shared/types'

interface DashboardPageProps {
  projects: CertificateProject[]
  onOpenProject: (project: CertificateProject) => void
  onCreateProjectPrompt: () => void
  onImportProject: () => void
  onGoToProjects: () => void
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  projects,
  onOpenProject,
  onCreateProjectPrompt,
  onImportProject,
  onGoToProjects
}) => {
  const totalCerts = projects.reduce(
    (sum, p) => sum + p.batches.reduce((bSum, b) => bSum + b.successCount, 0),
    0
  )
  const totalBatches = projects.reduce((sum, p) => sum + p.batches.length, 0)

  const recentProjects = projects.filter((p) => !p.archived).slice(0, 4)

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Universal Certificate Studio
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Offline bulk certificate generation for any organization, event, or design.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onImportProject}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Upload className="w-4 h-4" /> Import Backup
          </button>
          <button
            type="button"
            onClick={onCreateProjectPrompt}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium shadow-sm"
          >
            <FolderPlus className="w-4 h-4" /> Create New Project
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Total Projects</div>
            <div className="text-2xl font-bold">{projects.length}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">
              Certificates Generated
            </div>
            <div className="text-2xl font-bold">{totalCerts}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">
              Generation Batches
            </div>
            <div className="text-2xl font-bold">{totalBatches}</div>
          </div>
        </div>
      </div>

      {/* Recent Projects */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold">Recent Projects</h2>
          <button
            type="button"
            onClick={onGoToProjects}
            className="text-sm text-sky-600 hover:underline font-medium"
          >
            View All Projects →
          </button>
        </div>

        {recentProjects.length === 0 ? (
          <div className="text-center py-10 text-slate-500 text-sm">
            No projects yet. Click &quot;Create New Project&quot; to get started.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recentProjects.map((p) => (
              <div
                key={p.id}
                onClick={() => onOpenProject(p)}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-600 cursor-pointer transition-colors flex items-center justify-between"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-base truncate">{p.name}</div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {p.description || 'No description'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-2 flex gap-3">
                    <span>{p.templates.length} template(s)</span>
                    <span>{p.fields.length} field(s)</span>
                    <span>{p.batches.length} batch(es)</span>
                  </div>
                </div>
                <FolderOpen className="w-5 h-5 text-sky-600 shrink-0 ml-3" />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
