import { dialog } from 'electron'
import fs from 'fs/promises'
import { join, extname, basename } from 'path'
import { randomUUID } from 'crypto'
import { PDFDocument } from 'pdf-lib'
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

export async function addTemplateToProject(
  projectId: string,
  sourcePath: string,
  pageIndex = 0
): Promise<CertificateTemplate> {
  const project = await getProject(projectId)
  if (!project) throw new Error('Project not found')

  const dirs = ensureProjectSubdirs(projectId)
  const ext = extname(sourcePath).toLowerCase()
  const originalName = basename(sourcePath)
  const id = randomUUID()
  const destFileName = `${id}${ext}`
  const destPath = join(dirs.templates, destFileName)

  await fs.copyFile(sourcePath, destPath)
  const bytes = await fs.readFile(destPath)

  let type: 'png' | 'jpg' | 'pdf' = 'png'
  let width = 842
  let height = 595
  let pageCount = 1
  let resolvedPageIndex = 0

  if (ext === '.pdf') {
    type = 'pdf'
    const pdfDoc = await PDFDocument.load(bytes)
    pageCount = pdfDoc.getPageCount()
    resolvedPageIndex = Math.min(Math.max(0, pageIndex), Math.max(0, pageCount - 1))
    const page = pdfDoc.getPage(resolvedPageIndex)
    const size = page.getSize()
    width = size.width
    height = size.height
  } else if (ext === '.jpg' || ext === '.jpeg') {
    type = 'jpg'
    const tempDoc = await PDFDocument.create()
    const img = await tempDoc.embedJpg(bytes)
    width = img.width
    height = img.height
  } else {
    type = 'png'
    const tempDoc = await PDFDocument.create()
    const img = await tempDoc.embedPng(bytes)
    width = img.width
    height = img.height
  }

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
  const ext = extname(filePath).toLowerCase()
  if (ext === '.jpg' || ext === '.jpeg') {
    return `data:image/jpeg;base64,${bytes.toString('base64')}`
  }
  if (ext === '.pdf') {
    return `data:application/pdf;base64,${bytes.toString('base64')}`
  }
  return `data:image/png;base64,${bytes.toString('base64')}`
}
