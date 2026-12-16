import React, { useEffect, useState } from 'react'
import { Toaster } from 'react-hot-toast'
import toast from 'react-hot-toast'
import type { AppSettings, CertificateProject, DataRecord } from '@shared/types'
import type { NavPage } from './types/ui'
import { Sidebar } from './components/Sidebar'
import { DashboardPage } from './pages/DashboardPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { TemplateEditorPage } from './pages/TemplateEditorPage'
import { DataImportPage } from './pages/DataImportPage'
import { BulkGeneratorPage } from './pages/BulkGeneratorPage'
import { EmailAutomationPage } from './pages/EmailAutomationPage'
import { HistoryPage } from './pages/HistoryPage'
import { SettingsPage } from './pages/SettingsPage'

export function App(): React.ReactElement {
  const [page, setPage] = useState<NavPage>('dashboard')
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [projects, setProjects] = useState<CertificateProject[]>([])
  const [activeProject, setActiveProject] = useState<CertificateProject | null>(null)

  // Active dataset in memory for the active project
  const [records, setRecords] = useState<DataRecord[]>([])
  const [columns, setColumns] = useState<string[]>([])
  const [appVersion, setAppVersion] = useState<string>('1.0.0')
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [sourceType, setSourceType] = useState<
    'excel' | 'csv' | 'paste-list' | 'paste-structured'
  >('excel')

  const loadInitial = async () => {
    const [appSettings, projectList, version] = await Promise.all([
      window.certStudio.getAppSettings(),
      window.certStudio.listProjects(),
      window.certStudio.getAppVersion()
    ])
    setSettings(appSettings)
    setProjects(projectList)
    setAppVersion(version)
  }

  useEffect(() => {
    void loadInitial()
  }, [])

  // Apply theme
  useEffect(() => {
    if (!settings) return
    const root = document.documentElement
    const isDark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)
    root.classList.toggle('dark', isDark)
  }, [settings?.theme])

  const handleOpenProject = (project: CertificateProject) => {
    setActiveProject(project)
    setRecords([])
    setColumns([])
    setMapping(project.savedMapping || {})
    setPage('editor')
  }

  const handleCreateProject = async (name: string, description: string) => {
    const created = await window.certStudio.createProject({ name, description })
    setProjects((prev) => [created, ...prev])
    handleOpenProject(created)
    toast.success(`Project "${created.name}" created`)
  }

  const handleSaveProject = async (updated: CertificateProject) => {
    const saved = await window.certStudio.saveProject(updated)
    setActiveProject(saved)
    setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)))
  }

  const handleReloadProject = async (projectId: string) => {
    const fresh = await window.certStudio.getProject(projectId)
    if (fresh) {
      setActiveProject(fresh)
      setProjects((prev) => prev.map((p) => (p.id === fresh.id ? fresh : p)))
    }
  }

  const handleDuplicateProject = async (projectId: string) => {
    const copy = await window.certStudio.duplicateProject(projectId)
    setProjects((prev) => [copy, ...prev])
    toast.success(`Duplicated as "${copy.name}"`)
  }

  const handleDeleteProject = async (projectId: string) => {
    await window.certStudio.deleteProject(projectId)
    setProjects((prev) => prev.filter((p) => p.id !== projectId))
    if (activeProject?.id === projectId) {
      setActiveProject(null)
      setPage('projects')
    }
    toast.success('Project deleted')
  }

  const handleToggleArchive = async (project: CertificateProject) => {
    await handleSaveProject({ ...project, archived: !project.archived })
    toast.success(project.archived ? 'Project unarchived' : 'Project archived')
  }

  const handleExportProject = async (projectId: string) => {
    const res = await window.certStudio.exportProject(projectId)
    if (res.success) {
      toast.success('Project exported successfully')
    } else if (res.error) {
      toast.error(res.error)
    }
  }

  const handleImportProject = async () => {
    const res = await window.certStudio.importProject()
    if (res.success && res.project) {
      setProjects((prev) => [res.project!, ...prev])
      handleOpenProject(res.project)
      toast.success(`Imported "${res.project.name}"`)
    } else if (res.error) {
      toast.error(res.error)
    }
  }

  const handleSaveSettings = async (partial: Partial<AppSettings>) => {
    const next = await window.certStudio.saveAppSettings(partial)
    setSettings(next)
    toast.success('Settings saved')
  }

  if (!settings) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Loading Universal Certificate Studio...
      </div>
    )
  }

  return (
    <div className="h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      <Toaster position="bottom-right" />
      <Sidebar
        activePage={page}
        onNavigate={setPage}
        activeProject={activeProject}
        recordCount={records.length}
        appVersion={appVersion}
      />

      <main className="flex-1 overflow-y-auto min-w-0">
        {page === 'dashboard' && (
          <DashboardPage
            projects={projects}
            onOpenProject={handleOpenProject}
            onCreateProjectPrompt={() => setPage('projects')}
            onImportProject={handleImportProject}
            onGoToProjects={() => setPage('projects')}
          />
        )}

        {page === 'projects' && (
          <ProjectsPage
            projects={projects}
            onOpenProject={handleOpenProject}
            onCreateProject={handleCreateProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onToggleArchive={handleToggleArchive}
            onExportProject={handleExportProject}
            onImportProject={handleImportProject}
          />
        )}

        {page === 'editor' && activeProject && (
          <TemplateEditorPage
            project={activeProject}
            globalFonts={settings.globalFonts}
            onSaveProject={handleSaveProject}
            onNextStep={() => setPage('data')}
          />
        )}

        {page === 'data' && activeProject && (
          <DataImportPage
            project={activeProject}
            records={records}
            columns={columns}
            mapping={mapping}
            sourceType={sourceType}
            onUpdateData={(d) => {
              setRecords(d.records)
              setColumns(d.columns)
              setMapping(d.mapping)
              setSourceType(d.sourceType)
            }}
            onSaveProject={handleSaveProject}
            onNextStep={() => setPage('generate')}
          />
        )}

        {page === 'generate' && activeProject && (
          <BulkGeneratorPage
            project={activeProject}
            records={records}
            mapping={mapping}
            sourceType={sourceType}
            onSaveProject={handleSaveProject}
            onProjectReload={handleReloadProject}
            onViewHistory={() => setPage('history')}
          />
        )}

        {page === 'email' && activeProject && (
          <EmailAutomationPage
            project={activeProject}
            settings={settings}
            records={records}
            columns={columns}
            mapping={mapping}
            onSaveProject={handleSaveProject}
            onReloadSettings={async () => {
              const s = await window.certStudio.getAppSettings()
              setSettings(s)
            }}
          />
        )}

        {page === 'history' && activeProject && (
          <HistoryPage project={activeProject} />
        )}

        {page === 'settings' && (
          <SettingsPage
            settings={settings}
            appVersion={appVersion}
            onSaveSettings={handleSaveSettings}
          />
        )}
      </main>
    </div>
  )
}

export default App
