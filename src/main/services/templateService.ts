import { dialog } from 'electron'
import fs from 'fs/promises'
import { join, extname, basename } from 'path'
import { randomUUID } from 'crypto'
import type { CertificateTemplate } from '@shared/types'
import { ensureProjectSubdirs, getProject, saveProject } from './projectService'

export async function pickTemplateFile(): Promise<string | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Select Certificate Template',
    filters: [
      { name: 'Certificate Templates', extensions: ['png', 'jpg', 'jpeg', 'pdf'] }
    ],
    properties: ['openFile']
  })
  if (canceled || filePaths.length === 0) return null
  return filePaths[0]
}

import {
  detectTemplateFormat,
  validateAndInspectTemplate,
  type DetectedTemplateFormat
} from './templateFormat'

export { detectTemplateFormat, validateAndInspectTemplate, type DetectedTemplateFormat }

export async function addTemplateToProject(
  projectId: string,
  sourcePath: string,
  pageIndex = 0
): Promise<CertificateTemplate> {
  const project = await getProject(projectId)
  if (!project) throw new Error('Project not found')

  const bytes = await fs.readFile(sourcePath)
  const { type, width, height, pageCount, pageIndex: resolvedPageIndex } =
    await validateAndInspectTemplate(bytes, pageIndex)

  const dirs = ensureProjectSubdirs(projectId)
  const originalName = basename(sourcePath)
  const id = randomUUID()
  const destExt = type === 'pdf' ? '.pdf' : type === 'jpg' ? '.jpg' : '.png'
  const destFileName = `${id}${destExt}`
  const destPath = join(dirs.templates, destFileName)

  await fs.writeFile(destPath, bytes)

  const template: CertificateTemplate = {
    id,
    name: originalName.replace(/\.[^/.]+$/, ''),
    fileName: originalName,
    filePath: destPath,
    type,
    pageIndex: resolvedPageIndex,
    pageCount,
    width,
    height,
    addedAt: new Date().toISOString()
  }

  project.templates.push(template)
  if (!project.defaultTemplateId) {
    project.defaultTemplateId = template.id
  }
  await saveProject(project)
  return template
}

export async function readTemplateDataUrl(filePath: string): Promise<string> {
  const bytes = await fs.readFile(filePath)
  let format: DetectedTemplateFormat
  try {
    format = detectTemplateFormat(bytes)
  } catch {
    const ext = extname(filePath).toLowerCase()
    format = ext === '.jpg' || ext === '.jpeg' ? 'jpg' : ext === '.pdf' ? 'pdf' : 'png'
  }
  if (format === 'jpg') {
    return `data:image/jpeg;base64,${bytes.toString('base64')}`
  }
  if (format === 'pdf') {
    return `data:application/pdf;base64,${bytes.toString('base64')}`
  }
  return `data:image/png;base64,${bytes.toString('base64')}`
}
