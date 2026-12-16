import { app, ipcMain, dialog, shell, BrowserWindow } from 'electron'
import fs from 'fs/promises'
import { join, basename, extname } from 'path'
import { randomUUID } from 'crypto'
import { getAppSettings, saveAppSettings } from './settingsStore'
import {
  listProjects,
  getProject,
  createProject,
  saveProject,
  duplicateProject,
  deleteProject,
  exportProject,
  importProject,
  ensureProjectSubdirs
} from './services/projectService'
import {
  pickTemplateFile,
  addTemplateToProject,
  readTemplateDataUrl
} from './services/templateService'
import { pickSpreadsheetFile, parseSpreadsheet } from './services/excelImportService'
import { generatePreviewPdf } from './services/pdfGeneratorService'
import { runBulkGeneration, cancelBulkGeneration } from './services/bulkGenerationService'
import {
  sanitizeAccountForRenderer,
  saveEmailAccountConfig,
  disconnectEmailAccountConfig,
  testEmailConnection,
  sendTestEmail,
  processEmailBatch,
  pauseEmailBatch,
  resumeEmailBatch,
  cancelEmailBatch,
  retryFailedEmails
} from './services/emailService'
import type {
  AppSettings,
  BulkGenerationRequest,
  CertificateProject,
  EmailBatch,
  FontDefinition,
  SinglePreviewRequest
} from '@shared/types'

export function registerIpcHandlers(): void {
  // App Settings
  ipcMain.handle('app:getSettings', () => {
    const s = getAppSettings()
    return { ...s, emailAccount: sanitizeAccountForRenderer(s.emailAccount) }
  })
  ipcMain.handle('app:saveSettings', (_e, partial: Partial<AppSettings>) =>
    saveAppSettings(partial)
  )

  // Projects
  ipcMain.handle('projects:list', () => listProjects())
  ipcMain.handle('projects:get', (_e, projectId: string) => getProject(projectId))
  ipcMain.handle(
    'projects:create',
    (_e, input: { name: string; description: string }) => createProject(input)
  )
  ipcMain.handle('projects:save', (_e, project: CertificateProject) =>
    saveProject(project)
  )
  ipcMain.handle(
    'projects:duplicate',
    (_e, projectId: string, newName?: string) => duplicateProject(projectId, newName)
  )
  ipcMain.handle('projects:delete', (_e, projectId: string) =>
    deleteProject(projectId)
  )
  ipcMain.handle('projects:export', (_e, projectId: string) =>
    exportProject(projectId)
  )
  ipcMain.handle('projects:import', () => importProject())

  // Templates & Fonts
  ipcMain.handle('templates:pickFile', () => pickTemplateFile())
  ipcMain.handle(
    'templates:addToProject',
    (_e, projectId: string, sourcePath: string, pageIndex?: number) =>
      addTemplateToProject(projectId, sourcePath, pageIndex)
  )
  ipcMain.handle('templates:readDataUrl', (_e, filePath: string) =>
    readTemplateDataUrl(filePath)
  )

  ipcMain.handle('fonts:pickFile', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Select Custom Font (.ttf / .otf)',
      filters: [{ name: 'Font Files', extensions: ['ttf', 'otf'] }],
      properties: ['openFile']
    })
    return canceled || filePaths.length === 0 ? null : filePaths[0]
  })

  ipcMain.handle(
    'fonts:addToProject',
    async (
      _e,
      projectId: string,
      label: string,
      regularPath: string,
      boldPath?: string
    ): Promise<FontDefinition> => {
      const project = await getProject(projectId)
      if (!project) throw new Error('Project not found')
      const dirs = ensureProjectSubdirs(projectId)
      const key = `custom_${randomUUID().slice(0, 8)}`
      const regDest = join(dirs.fonts, `${key}_reg${extname(regularPath)}`)
      await fs.copyFile(regularPath, regDest)

      let boldDest: string | undefined
      if (boldPath) {
        boldDest = join(dirs.fonts, `${key}_bold${extname(boldPath)}`)
        await fs.copyFile(boldPath, boldDest)
      }

      const fontDef: FontDefinition = {
        key,
        label: label.trim() || basename(regularPath, extname(regularPath)),
        regularPath: regDest,
        boldPath: boldDest,
        isCustom: true
      }

      project.fonts.push(fontDef)
      await saveProject(project)
      return fontDef
    }
  )

  // Data Import
  ipcMain.handle('data:pickSpreadsheet', () => pickSpreadsheetFile())
  ipcMain.handle(
    'data:parseSpreadsheet',
    (_e, filePath: string, sheetName?: string, headerRowIndex?: number) =>
      parseSpreadsheet(filePath, sheetName, headerRowIndex)
  )

  // Folders & Files
  ipcMain.handle('fs:pickOutputFolder', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Select Output Folder',
      properties: ['openDirectory', 'createDirectory']
    })
    return canceled || filePaths.length === 0 ? null : filePaths[0]
  })

  ipcMain.handle('fs:openFolder', async (_e, folderPath: string) => {
    await shell.openPath(folderPath)
  })

  ipcMain.handle('fs:openFile', async (_e, filePath: string) => {
    await shell.openPath(filePath)
  })

  // Preview & Bulk Generation
  ipcMain.handle('pdf:preview', (_e, req: SinglePreviewRequest) =>
    generatePreviewPdf(req)
  )

  ipcMain.handle('pdf:startBulk', async (event, req: BulkGenerationRequest) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    return runBulkGeneration(req, (progress) => {
      win?.webContents.send('pdf:bulkProgress', progress)
    })
  })

  ipcMain.handle('pdf:cancelBulk', (_e, jobId: string) => {
    cancelBulkGeneration(jobId)
  })

  // Email Automation
  ipcMain.handle(
    'email:saveAccount',
    (
      _e,
      input: {
        email: string
        host: string
        port: number
        secure: boolean
        username: string
        password?: string
        senderName: string
        replyTo?: string
      }
    ) => saveEmailAccountConfig(input)
  )

  ipcMain.handle('email:disconnectAccount', () => {
    disconnectEmailAccountConfig()
  })

  ipcMain.handle('email:testConnection', () => testEmailConnection())

  ipcMain.handle(
    'email:sendTest',
    (
      _e,
      input: {
        toEmail: string
        subject: string
        html: string
        senderName?: string
        replyTo?: string
      }
    ) => sendTestEmail(input)
  )

  ipcMain.handle('email:startBatch', async (event, batch: EmailBatch) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    return processEmailBatch(batch, (progress) => {
      win?.webContents.send('email:progress', progress)
    })
  })

  ipcMain.handle('email:pauseBatch', (_e, batchId: string) => {
    pauseEmailBatch(batchId)
  })

  ipcMain.handle('email:resumeBatch', (_e, batchId: string) => {
    resumeEmailBatch(batchId)
  })

  ipcMain.handle('email:cancelBatch', (_e, batchId: string) => {
    cancelEmailBatch(batchId)
  })

  ipcMain.handle('app:getVersion', () => app.getVersion())

  const ALLOWED_EXTERNAL_URLS = new Set([
    'https://www.saugatrauniyar.com.np/',
    'https://raw-swag.github.io/certiflow/',
    'https://github.com/raw-swag/certiflow',
    'https://github.com/raw-swag/certiflow/issues/new'
  ])

  ipcMain.handle('app:openExternalUrl', async (_e, url: string) => {
    if (!ALLOWED_EXTERNAL_URLS.has(url)) {
      return { success: false, error: 'URL is not in the allowed external links list.' }
    }
    try {
      await shell.openExternal(url)
      return { success: true }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to open external URL.'
      }
    }
  })

  ipcMain.handle(
    'email:retryFailed',
    async (
      event,
      input: { projectId: string; batchId: string; jobIds?: string[] }
    ) => {
      const win = BrowserWindow.fromWebContents(event.sender)
      return retryFailedEmails(input.projectId, input.batchId, input.jobIds, (progress) => {
        win?.webContents.send('email:progress', progress)
      })
    }
  )
}
