import React, { useState } from 'react'
import {
  FolderPlus,
  FolderOpen,
  Copy,
  Trash2,
  Download,
  Upload,
  Archive
} from 'lucide-react'
import type { CertificateProject } from '@shared/types'

interface ProjectsPageProps {
  projects: CertificateProject[]
  onOpenProject: (project: CertificateProject) => void
  onCreateProject: (name: string, description: string) => Promise<void>
  onDuplicateProject: (projectId: string) => Promise<void>
  onDeleteProject: (projectId: string) => Promise<void>
  onToggleArchive: (project: CertificateProject) => Promise<void>
  onExportProject: (projectId: string) => Promise<void>
  onImportProject: () => Promise<void>
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({
  projects,
  onOpenProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onToggleArchive,
  onExportProject,
  onImportProject
}) => {
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await onCreateProject(name, description)
    setName('')
    setDescription('')
    setShowCreate(false)
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">My Projects</h1>
          <p className="text-sm text-slate-500">
            Each project stores its own templates, dynamic fields, fonts, and batch history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onImportProject}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
          >
            <Upload className="w-4 h-4" /> Import
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
          >
            <FolderPlus className="w-4 h-4" /> New Project
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 rounded-xl border border-sky-300 dark:border-sky-800 p-5 space-y-3"
        >
          <h2 className="font-semibold text-base">Create New Certificate Project</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Project Name (e.g. Annual Tech Fest 2026)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-sky-600 text-white text-sm font-medium"
            >
              Create Project
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((p) => (
          <div
            key={p.id}
            className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between ${
              p.archived ? 'opacity-60' : ''
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-base truncate">{p.name}</h3>
                {p.archived && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600">
                    Archived
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                {p.description || 'No description'}
              </p>
              <div className="text-xs text-slate-400 mt-3 space-y-1">
                <div>Templates: {p.templates.length}</div>
                <div>Fields: {p.fields.length}</div>
                <div>Batches: {p.batches.length}</div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => onOpenProject(p)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
              >
                <FolderOpen className="w-3.5 h-3.5" /> Open
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onDuplicateProject(p.id)}
                  title="Duplicate"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onExportProject(p.id)}
                  title="Export Backup"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleArchive(p)}
                  title={p.archived ? 'Unarchive' : 'Archive'}
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteProject(p.id)}
                  title="Delete"
                  className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-500 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
