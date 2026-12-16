import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  BulkGenerationProgress,
  BulkGenerationRequest,
  CertificateProject,
  SinglePreviewRequest,
  EmailBatch,
  EmailQueueProgress,
  UniversalCertificateAPI
} from '@shared/types'

const api: UniversalCertificateAPI = {
  getAppSettings: () => ipcRenderer.invoke('app:getSettings'),
  saveAppSettings: (partial: Partial<AppSettings>) =>
    ipcRenderer.invoke('app:saveSettings', partial),
  getAppVersion: () => ipcRenderer.invoke('app:getVersion'),
  openExternalUrl: (url: string) => ipcRenderer.invoke('app:openExternalUrl', url),

  listProjects: () => ipcRenderer.invoke('projects:list'),
  getProject: (projectId: string) => ipcRenderer.invoke('projects:get', projectId),
  createProject: (input: { name: string; description: string }) =>
    ipcRenderer.invoke('projects:create', input),
  saveProject: (project: CertificateProject) =>
    ipcRenderer.invoke('projects:save', project),
  duplicateProject: (projectId: string, newName?: string) =>
    ipcRenderer.invoke('projects:duplicate', projectId, newName),
  deleteProject: (projectId: string) =>
    ipcRenderer.invoke('projects:delete', projectId),
  exportProject: (projectId: string) =>
    ipcRenderer.invoke('projects:export', projectId),
  importProject: () => ipcRenderer.invoke('projects:import'),

  pickTemplateFile: () => ipcRenderer.invoke('templates:pickFile'),
  addTemplateToProject: (projectId: string, sourcePath: string, pageIndex?: number) =>
    ipcRenderer.invoke('templates:addToProject', projectId, sourcePath, pageIndex),
  readTemplateDataUrl: (filePath: string) =>
    ipcRenderer.invoke('templates:readDataUrl', filePath),

  pickFontFile: () => ipcRenderer.invoke('fonts:pickFile'),
  addFontToProject: (
    projectId: string,
    label: string,
    regularPath: string,
    boldPath?: string
  ) => ipcRenderer.invoke('fonts:addToProject', projectId, label, regularPath, boldPath),

  pickSpreadsheetFile: () => ipcRenderer.invoke('data:pickSpreadsheet'),
  parseSpreadsheet: (filePath: string, sheetName?: string, headerRowIndex?: number) =>
    ipcRenderer.invoke('data:parseSpreadsheet', filePath, sheetName, headerRowIndex),

  pickOutputFolder: () => ipcRenderer.invoke('fs:pickOutputFolder'),
  openFolder: (folderPath: string) => ipcRenderer.invoke('fs:openFolder', folderPath),
  openFile: (filePath: string) => ipcRenderer.invoke('fs:openFile', filePath),

  generatePreviewPdf: (req: SinglePreviewRequest) =>
    ipcRenderer.invoke('pdf:preview', req),
  startBulkGeneration: (req: BulkGenerationRequest) =>
    ipcRenderer.invoke('pdf:startBulk', req),
  cancelBulkGeneration: (jobId: string) =>
    ipcRenderer.invoke('pdf:cancelBulk', jobId),
  onBulkProgress: (callback: (progress: BulkGenerationProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: BulkGenerationProgress) =>
      callback(progress)
    ipcRenderer.on('pdf:bulkProgress', handler)
    return () => ipcRenderer.removeListener('pdf:bulkProgress', handler)
  },

  // Email Automation
  saveEmailAccount: (input) => ipcRenderer.invoke('email:saveAccount', input),
  disconnectEmailAccount: () => ipcRenderer.invoke('email:disconnectAccount'),
  testEmailConnection: () => ipcRenderer.invoke('email:testConnection'),
  sendTestEmail: (input) => ipcRenderer.invoke('email:sendTest', input),
  startEmailBatch: (batch: EmailBatch) => ipcRenderer.invoke('email:startBatch', batch),
  pauseEmailBatch: (batchId: string) => ipcRenderer.invoke('email:pauseBatch', batchId),
  resumeEmailBatch: (batchId: string) => ipcRenderer.invoke('email:resumeBatch', batchId),
  cancelEmailBatch: (batchId: string) => ipcRenderer.invoke('email:cancelBatch', batchId),
  retryFailedEmails: (input) => ipcRenderer.invoke('email:retryFailed', input),
  onEmailProgress: (callback: (progress: EmailQueueProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: EmailQueueProgress) =>
      callback(progress)
    ipcRenderer.on('email:progress', handler)
    return () => ipcRenderer.removeListener('email:progress', handler)
  }
}

contextBridge.exposeInMainWorld('certStudio', api)
