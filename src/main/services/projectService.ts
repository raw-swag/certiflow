import { app, dialog } from 'electron'
import fs from 'fs/promises'
import { existsSync, mkdirSync } from 'fs'
import { join, basename } from 'path'
import { randomUUID } from 'crypto'
import type { CertificateProject } from '@shared/types'
import { createNewProjectObject } from '@shared/defaults'
import { getAppSettings, pushRecentProject } from '../settingsStore'

export function getStudioRootDir(): string {
  const dir = join(app.getPath('userData'), 'UniversalCertificateStudio')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

export function getProjectsRootDir(): string {
  const dir = join(getStudioRootDir(), 'projects')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

export function getProjectDir(projectId: string): string {
  return join(getProjectsRootDir(), projectId)
}

export function ensureProjectSubdirs(projectId: string): {
  root: string
  templates: string
  fonts: string
  batches: string
  reports: string
} {
  const root = getProjectDir(projectId)
  const templates = join(root, 'templates')
  const fonts = join(root, 'fonts')
  const batches = join(root, 'batches')
  const reports = join(root, 'reports')

  for (const d of [root, templates, fonts, batches, reports]) {
    if (!existsSync(d)) mkdirSync(d, { recursive: true })
  }
  return { root, templates, fonts, batches, reports }
}

export async function listProjects(): Promise<CertificateProject[]> {
  const root = getProjectsRootDir()
  const entries = await fs.readdir(root, { withFileTypes: true })
  const projects: CertificateProject[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const jsonPath = join(root, entry.name, 'project.json')
    if (!existsSync(jsonPath)) continue
    try {
      const raw = await fs.readFile(jsonPath, 'utf-8')
      const parsed = JSON.parse(raw) as CertificateProject
      projects.push(parsed)
    } catch {
      // Skip corrupted project folder
    }
  }

  return projects.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  )
}

export async function getProject(projectId: string): Promise<CertificateProject | null> {
  const jsonPath = join(getProjectDir(projectId), 'project.json')
  if (!existsSync(jsonPath)) return null
  const raw = await fs.readFile(jsonPath, 'utf-8')
  const project = JSON.parse(raw) as CertificateProject
  pushRecentProject(projectId)
  return project
}

export async function createProject(input: {
  name: string
  description: string
}): Promise<CertificateProject> {
  const id = randomUUID()
  ensureProjectSubdirs(id)
  const settings = getAppSettings()
  const project = createNewProjectObject(
    id,
    input.name,
    input.description,
    settings.defaultOutputFolder
  )
  await saveProject(project)
  pushRecentProject(id)
  return project
}

export async function saveProject(project: CertificateProject): Promise<CertificateProject> {
  ensureProjectSubdirs(project.id)
  const updated: CertificateProject = {
    ...project,
    updatedAt: new Date().toISOString()
  }
  const jsonPath = join(getProjectDir(project.id), 'project.json')
  await fs.writeFile(jsonPath, JSON.stringify(updated, null, 2), 'utf-8')
  return updated
}

export async function duplicateProject(
  projectId: string,
  newName?: string
): Promise<CertificateProject> {
  const source = await getProject(projectId)
  if (!source) throw new Error('Source project not found')

  const newId = randomUUID()
  const dirs = ensureProjectSubdirs(newId)
  const now = new Date().toISOString()

  // Copy templates
  const newTemplates = []
  for (const tpl of source.templates) {
    const destPath = join(dirs.templates, basename(tpl.filePath))
    if (existsSync(tpl.filePath)) {
      await fs.copyFile(tpl.filePath, destPath)
    }
    newTemplates.push({ ...tpl, filePath: destPath })
  }

  // Copy custom fonts
  const newFonts = []
  for (const font of source.fonts) {
    const destReg = join(dirs.fonts, basename(font.regularPath))
    if (existsSync(font.regularPath)) {
      await fs.copyFile(font.regularPath, destReg)
    }
    let destBold: string | undefined
    if (font.boldPath && existsSync(font.boldPath)) {
      destBold = join(dirs.fonts, basename(font.boldPath))
      await fs.copyFile(font.boldPath, destBold)
    }
    newFonts.push({ ...font, regularPath: destReg, boldPath: destBold })
  }

  const copy: CertificateProject = {
    ...source,
    id: newId,
    name: newName?.trim() || `${source.name} (Copy)`,
    createdAt: now,
    updatedAt: now,
    templates: newTemplates,
    fonts: newFonts,
    batches: []
  }

  await saveProject(copy)
  pushRecentProject(newId)
  return copy
}

export async function deleteProject(projectId: string): Promise<void> {
  const dir = getProjectDir(projectId)
  if (existsSync(dir)) {
    await fs.rm(dir, { recursive: true, force: true })
  }
}

interface ExportedProjectBundle {
  format: 'universal-certificate-studio-project-v1'
  exportedAt: string
  project: CertificateProject
  assets: {
    templates: Record<string, string>
    fonts: Record<string, string>
  }
}

export async function exportProject(
  projectId: string
): Promise<{ success: boolean; filePath?: string; error?: string }> {
  const project = await getProject(projectId)
  if (!project) return { success: false, error: 'Project not found' }

  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Export Certificate Project',
    defaultPath: `${project.name.replace(/[^a-zA-Z0-9-_ ]/g, '_')}.ucsproj.json`,
    filters: [{ name: 'Universal Certificate Project', extensions: ['ucsproj.json', 'json'] }]
  })

  if (canceled || !filePath) return { success: false }

  const templates: Record<string, string> = {}
  for (const tpl of project.templates) {
    if (existsSync(tpl.filePath)) {
      const buf = await fs.readFile(tpl.filePath)
      templates[basename(tpl.filePath)] = buf.toString('base64')
    }
  }

  const fonts: Record<string, string> = {}
  for (const font of project.fonts) {
    if (existsSync(font.regularPath)) {
      fonts[basename(font.regularPath)] = (await fs.readFile(font.regularPath)).toString('base64')
    }
    if (font.boldPath && existsSync(font.boldPath)) {
      fonts[basename(font.boldPath)] = (await fs.readFile(font.boldPath)).toString('base64')
    }
  }

  const bundle: ExportedProjectBundle = {
    format: 'universal-certificate-studio-project-v1',
    exportedAt: new Date().toISOString(),
    project,
    assets: { templates, fonts }
  }

  await fs.writeFile(filePath, JSON.stringify(bundle, null, 2), 'utf-8')
  return { success: true, filePath }
}

export async function importProject(): Promise<{
  success: boolean
  project?: CertificateProject
  error?: string
}> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Import Certificate Project',
    filters: [{ name: 'Universal Certificate Project', extensions: ['json'] }],
    properties: ['openFile']
  })

  if (canceled || filePaths.length === 0) return { success: false }

  try {
    const raw = await fs.readFile(filePaths[0], 'utf-8')
    const bundle = JSON.parse(raw) as ExportedProjectBundle
    if (
      bundle.format !== 'universal-certificate-studio-project-v1' ||
      !bundle.project ||
      !bundle.project.name
    ) {
      return { success: false, error: 'Invalid project backup file format.' }
    }

    const newId = randomUUID()
    const dirs = ensureProjectSubdirs(newId)

    for (const [fileName, b64] of Object.entries(bundle.assets?.templates || {})) {
      await fs.writeFile(join(dirs.templates, fileName), Buffer.from(b64, 'base64'))
    }
    for (const [fileName, b64] of Object.entries(bundle.assets?.fonts || {})) {
      await fs.writeFile(join(dirs.fonts, fileName), Buffer.from(b64, 'base64'))
    }

    const imported: CertificateProject = {
      ...bundle.project,
      id: newId,
      name: `${bundle.project.name} (Imported)`,
      updatedAt: new Date().toISOString(),
      templates: bundle.project.templates.map((t) => ({
        ...t,
        filePath: join(dirs.templates, basename(t.filePath))
      })),
      fonts: bundle.project.fonts.map((f) => ({
        ...f,
        regularPath: join(dirs.fonts, basename(f.regularPath)),
        boldPath: f.boldPath ? join(dirs.fonts, basename(f.boldPath)) : undefined
      }))
    }

    await saveProject(imported)
    pushRecentProject(newId)
    return { success: true, project: imported }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to import project'
    }
  }
}
