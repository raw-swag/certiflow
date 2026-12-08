/**
 * Universal Certificate Studio — Shared TypeScript Contracts
 * Used across Main Process, Preload Bridge, and Renderer UI.
 */

export type FontWeight = 'normal' | 'bold'
export type FontStyle = 'normal' | 'italic'
export type TextAlign = 'left' | 'center' | 'right'
export type VerticalAlign = 'top' | 'middle' | 'bottom'
export type OverflowMode = 'shrink' | 'wrap' | 'truncate'
export type FieldType = 'text' | 'date' | 'serial'
export type DuplicateHandling = 'skip' | 'overwrite' | 'rename' | 'cancel'

/** A single registered font family available for use in field configs. */
export interface FontDefinition {
  key: string
  label: string
  regularPath: string
  boldPath?: string
  italicPath?: string
  isCustom?: boolean
}

/** Page size in PDF points (1pt = 1/72 inch). */
export interface PageSize {
  width: number
  height: number
}

/**
 * Dynamic field placed on a certificate template.
 * Coordinates (x, y) are in PDF points from the BOTTOM-LEFT of the page.
 */
export interface DynamicField {
  id: string
  /** Placeholder key without braces, e.g. "name", "certificate_id", "event_name" */
  key: string
  /** Human-readable label shown in the editor and mapping UI */
  label: string
  enabled: boolean
  fieldType: FieldType
  required: boolean
  defaultValue: string
  dateFormat?: string

  // Position & Dimensions (PDF points, bottom-left origin)
  x: number
  y: number
  width: number
  height: number
  rotation: number

  // Typography
  fontFamily: string
  fontSize: number
  fontWeight: FontWeight
  fontStyle: FontStyle
  underline: boolean
  fontColor: string
  letterSpacing: number
  lineSpacing: number

  // Layout & Overflow
  align: TextAlign
  verticalAlign: VerticalAlign
  overflowMode: OverflowMode
  maxLines: number

  // Optional cover rectangle behind text
  coverBox?: {
    enabled: boolean
    width: number
    height: number
    color: string
  }
}

export interface CertificateTemplate {
  id: string
  name: string
  fileName: string
  /** Absolute path inside project's templates/ directory */
  filePath: string
  type: 'png' | 'jpg' | 'pdf'
  /** For PDF templates: 0-based page index */
  pageIndex: number
  pageCount: number
  /** Dimensions in PDF points */
  width: number
  height: number
  addedAt: string
}

export interface NumberingConfig {
  mode: 'excel' | 'manual' | 'auto'
  prefix: string
  suffix: string
  startNumber: number
  digits: number
  year: string
  separator: string
  counterScope: 'batch' | 'project'
  currentCounter: number
}

export interface OutputConfig {
  outputFolder: string
  filenamePattern: string
  duplicateHandling: DuplicateHandling
  generateCombinedPdf: boolean
  includeInvalidRecords: boolean
}

export interface BatchHistoryEntry {
  id: string
  createdAt: string
  templateId: string
  templateName: string
  sourceType: 'excel' | 'csv' | 'paste-list' | 'paste-structured'
  totalRecords: number
  successCount: number
  failedCount: number
  skippedCount: number
  outputFolder: string
  durationMs: number
  combinedPdfPath?: string
  errors: Array<{ rowIndex: number; recordLabel: string; error: string }>
}

export interface CertificateProject {
  id: string
  name: string
  description: string
  createdAt: string
  updatedAt: string
  archived: boolean
  templates: CertificateTemplate[]
  defaultTemplateId: string | null
  fields: DynamicField[]
  fonts: FontDefinition[]
  numbering: NumberingConfig
  output: OutputConfig
  /** Maps DynamicField.key -> imported column name */
  savedMapping: Record<string, string>
  batches: BatchHistoryEntry[]
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  defaultOutputFolder: string
  recentProjectIds: string[]
  /** Built-in / global fonts available to all projects */
  globalFonts: FontDefinition[]
}

// ============================================================================
// Data Import & Records
// ============================================================================

export interface DataRecord {
  id: string
  rowIndex: number
  values: Record<string, string>
  selected: boolean
  errors: string[]
  isDuplicateId?: boolean
}

export interface ParsedSpreadsheetResult {
  filePath: string
  fileName: string
  sheetNames: string[]
  selectedSheet: string
  headerRowIndex: number
  columns: string[]
  rows: Array<Record<string, string>>
  totalRows: number
}

// ============================================================================
// Bulk Generation & Progress
// ============================================================================

export interface BulkGenerationRequest {
  projectId: string
  templateId: string
  records: DataRecord[]
  /** Maps DynamicField.key -> column name (or '__auto_serial__' / '__default__') */
  mapping: Record<string, string>
  sourceType: 'excel' | 'csv' | 'paste-list' | 'paste-structured'
  outputOverride?: Partial<OutputConfig>
}

export interface BulkGenerationProgress {
  jobId: string
  status: 'running' | 'completed' | 'cancelled' | 'error'
  total: number
  completed: number
  failed: number
  skipped: number
  currentRecord: string
  percentage: number
  errorMessage?: string
}

export interface BulkGenerationResult {
  success: boolean
  cancelled: boolean
  batch: BatchHistoryEntry
  generatedFiles: string[]
  combinedPdfPath?: string
  error?: string
}

export interface SinglePreviewRequest {
  projectId: string
  templateId: string
  recordValues: Record<string, string>
  mapping: Record<string, string>
  rowIndex: number
}

export interface SinglePreviewResult {
  success: boolean
  pdfBase64?: string
  error?: string
}

// ============================================================================
// Preload IPC API
// ============================================================================

export interface UniversalCertificateAPI {
  // App Settings
  getAppSettings: () => Promise<AppSettings>
  saveAppSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>

  // Projects
  listProjects: () => Promise<CertificateProject[]>
  getProject: (projectId: string) => Promise<CertificateProject | null>
  createProject: (input: { name: string; description: string }) => Promise<CertificateProject>
  saveProject: (project: CertificateProject) => Promise<CertificateProject>
  duplicateProject: (projectId: string, newName?: string) => Promise<CertificateProject>
  deleteProject: (projectId: string) => Promise<void>
  exportProject: (projectId: string) => Promise<{ success: boolean; filePath?: string; error?: string }>
  importProject: () => Promise<{ success: boolean; project?: CertificateProject; error?: string }>

  // Templates & Fonts
  pickTemplateFile: () => Promise<string | null>
  addTemplateToProject: (
    projectId: string,
    sourcePath: string,
    pageIndex?: number
  ) => Promise<CertificateTemplate>
  readTemplateDataUrl: (filePath: string) => Promise<string>
  pickFontFile: () => Promise<string | null>
  addFontToProject: (
    projectId: string,
    label: string,
    regularPath: string,
    boldPath?: string
  ) => Promise<FontDefinition>

  // Data Import (Excel / CSV)
  pickSpreadsheetFile: () => Promise<string | null>
  parseSpreadsheet: (
    filePath: string,
    sheetName?: string,
    headerRowIndex?: number
  ) => Promise<ParsedSpreadsheetResult>

  // Folder & File Dialogs
  pickOutputFolder: () => Promise<string | null>
  openFolder: (folderPath: string) => Promise<void>
  openFile: (filePath: string) => Promise<void>

  // Preview & Bulk Generation
  generatePreviewPdf: (req: SinglePreviewRequest) => Promise<SinglePreviewResult>
  startBulkGeneration: (req: BulkGenerationRequest) => Promise<BulkGenerationResult>
  cancelBulkGeneration: (jobId: string) => Promise<void>
  onBulkProgress: (callback: (progress: BulkGenerationProgress) => void) => () => void
}
