import fs from 'fs/promises'
import { existsSync } from 'fs'
import { PDFDocument, rgb, PDFFont, PDFPage, degrees } from 'pdf-lib'
import * as fontkit from '@pdf-lib/fontkit'
import type {
  CertificateProject,
  CertificateTemplate,
  DynamicField,
  FontDefinition,
  SinglePreviewRequest,
  SinglePreviewResult
} from '@shared/types'
import { formatSerialNumber } from '@shared/defaults'
import { getAppSettings } from '../settingsStore'
import { getProject } from './projectService'

function hexToRgb(hex: string) {
  const clean = (hex || '#0F172A').replace('#', '')
  const r = parseInt(clean.substring(0, 2), 16) / 255
  const g = parseInt(clean.substring(2, 4), 16) / 255
  const b = parseInt(clean.substring(4, 6), 16) / 255
  return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0 : g, isNaN(b) ? 0 : b)
}

interface EmbeddedFontSet {
  regular: PDFFont
  bold: PDFFont
}

interface CachedFontBytes {
  key: string
  regBytes: Uint8Array
  boldBytes?: Uint8Array
  needRegular: boolean
  needBold: boolean
}

export interface BatchRenderContext {
  templateBytes: Uint8Array
  cachedFonts: CachedFontBytes[]
}

export async function createBatchRenderContext(
  project: CertificateProject,
  template: CertificateTemplate
): Promise<BatchRenderContext> {
  if (!existsSync(template.filePath)) {
    throw new Error(`Template file not found: ${template.fileName}`)
  }
  const templateBytes = new Uint8Array(await fs.readFile(template.filePath))
  const allFonts = [...getAppSettings().globalFonts, ...project.fonts]

  // Determine which font families & weights are actually used by enabled fields
  const enabledFields = project.fields.filter((f) => f.enabled)
  const usedWeights = new Map<string, { regular: boolean; bold: boolean }>()
  for (const field of enabledFields) {
    const entry = usedWeights.get(field.fontFamily) || { regular: false, bold: false }
    if (field.fontWeight === 'bold') entry.bold = true
    else entry.regular = true
    usedWeights.set(field.fontFamily, entry)
  }

  const cachedFonts: CachedFontBytes[] = []
  for (const def of allFonts) {
    const weights = usedWeights.get(def.key)
    // Always keep at least the first font available as fallback
    if (!weights && cachedFonts.length > 0) continue
    if (!existsSync(def.regularPath)) continue
    try {
      const needRegular = weights ? weights.regular : true
      const needBold = weights ? weights.bold : false
      const regBytes = new Uint8Array(await fs.readFile(def.regularPath))
      let boldBytes: Uint8Array | undefined
      if (needBold && def.boldPath && existsSync(def.boldPath)) {
        boldBytes = new Uint8Array(await fs.readFile(def.boldPath))
      }
      cachedFonts.push({ key: def.key, regBytes, boldBytes, needRegular, needBold })
    } catch {
      // Skip unreadable font
    }
  }

  return { templateBytes, cachedFonts }
}

async function embedFontsFromCache(
  pdfDoc: PDFDocument,
  cachedFonts: CachedFontBytes[]
): Promise<Map<string, EmbeddedFontSet>> {
  const map = new Map<string, EmbeddedFontSet>()
  for (const entry of cachedFonts) {
    try {
      let regular: PDFFont | undefined
      let bold: PDFFont | undefined
      if (entry.needRegular || !entry.boldBytes) {
        regular = await pdfDoc.embedFont(entry.regBytes, { subset: true })
      }
      if (entry.needBold && entry.boldBytes) {
        bold = await pdfDoc.embedFont(entry.boldBytes, { subset: true })
      }
      const fallback = regular || bold!
      map.set(entry.key, {
        regular: regular || fallback,
        bold: bold || fallback
      })
    } catch {
      // Skip unreadable font
    }
  }
  return map
}

async function embedAllFonts(
  pdfDoc: PDFDocument,
  fontDefs: FontDefinition[]
): Promise<Map<string, EmbeddedFontSet>> {
  const map = new Map<string, EmbeddedFontSet>()
  for (const def of fontDefs) {
    if (!existsSync(def.regularPath)) continue
    try {
      const regBytes = await fs.readFile(def.regularPath)
      const regular = await pdfDoc.embedFont(regBytes, { subset: true })
      let bold = regular
      if (def.boldPath && existsSync(def.boldPath)) {
        const boldBytes = await fs.readFile(def.boldPath)
        bold = await pdfDoc.embedFont(boldBytes, { subset: true })
      }
      map.set(def.key, { regular, bold })
    } catch {
      // Skip unreadable font
    }
  }
  return map
}

function pickFont(
  fonts: Map<string, EmbeddedFontSet>,
  field: DynamicField
): PDFFont {
  const set = fonts.get(field.fontFamily) || fonts.values().next().value
  if (!set) {
    throw new Error(`No usable fonts found for field "${field.label}".`)
  }
  return field.fontWeight === 'bold' ? set.bold : set.regular
}

function measureTextWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  letterSpacing: number
): number {
  if (!text) return 0
  const base = font.widthOfTextAtSize(text, fontSize)
  if (!letterSpacing || letterSpacing <= 0) return base
  return base + Math.max(0, text.length - 1) * letterSpacing
}

function wrapTextToLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
  maxLines: number,
  letterSpacing: number
): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (measureTextWidth(candidate, font, fontSize, letterSpacing) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
      if (lines.length >= maxLines) break
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current)
  }
  return lines.slice(0, maxLines)
}

function resolveFieldLines(
  text: string,
  font: PDFFont,
  field: DynamicField
): { lines: string[]; fontSize: number } {
  const maxWidth = Math.max(20, field.width)
  let fontSize = field.fontSize

  if (field.overflowMode === 'shrink') {
    while (
      fontSize > 8 &&
      measureTextWidth(text, font, fontSize, field.letterSpacing) > maxWidth
    ) {
      fontSize -= 0.5
    }
    return { lines: [text], fontSize }
  }

  if (field.overflowMode === 'wrap') {
    const lines = wrapTextToLines(
      text,
      font,
      fontSize,
      maxWidth,
      Math.max(1, field.maxLines || 2),
      field.letterSpacing
    )
    return { lines, fontSize }
  }

  // truncate
  let truncated = text
  while (
    truncated.length > 1 &&
    measureTextWidth(`${truncated}...`, font, fontSize, field.letterSpacing) > maxWidth
  ) {
    truncated = truncated.slice(0, -1)
  }
  if (truncated !== text) truncated = `${truncated}...`
  return { lines: [truncated], fontSize }
}

function drawDynamicField(
  page: PDFPage,
  text: string,
  field: DynamicField,
  font: PDFFont
): void {
  if (!text) return

  if (field.coverBox?.enabled) {
    page.drawRectangle({
      x: field.x - field.coverBox.width / 2,
      y: field.y - field.coverBox.height * 0.3,
      width: field.coverBox.width,
      height: field.coverBox.height,
      color: hexToRgb(field.coverBox.color || '#FFFFFF')
    })
  }

  const { lines, fontSize } = resolveFieldLines(text, font, field)
  const color = hexToRgb(field.fontColor)
  const lineHeight = fontSize * (field.lineSpacing || 1.2)

  lines.forEach((line, idx) => {
    const lineWidth = measureTextWidth(line, font, fontSize, field.letterSpacing)
    let drawX = field.x
    if (field.align === 'center') drawX = field.x - lineWidth / 2
    else if (field.align === 'right') drawX = field.x - lineWidth

    const drawY = field.y - idx * lineHeight

    if (field.letterSpacing && field.letterSpacing > 0) {
      let cursor = drawX
      for (const ch of line) {
        page.drawText(ch, {
          x: cursor,
          y: drawY,
          size: fontSize,
          font,
          color,
          rotate: field.rotation ? degrees(field.rotation) : undefined
        })
        cursor += font.widthOfTextAtSize(ch, fontSize) + field.letterSpacing
      }
    } else {
      page.drawText(line, {
        x: drawX,
        y: drawY,
        size: fontSize,
        font,
        color,
        rotate: field.rotation ? degrees(field.rotation) : undefined
      })
    }

    if (field.underline) {
      page.drawLine({
        start: { x: drawX, y: drawY - 2 },
        end: { x: drawX + lineWidth, y: drawY - 2 },
        thickness: Math.max(0.75, fontSize * 0.06),
        color
      })
    }
  })
}

export function resolveRecordFieldValues(
  project: CertificateProject,
  recordValues: Record<string, string>,
  mapping: Record<string, string>,
  rowIndex: number
): Record<string, string> {
  const resolved: Record<string, string> = {}
  for (const field of project.fields) {
    const mappedCol = mapping[field.key]
    if (mappedCol === '__auto_serial__') {
      resolved[field.key] = formatSerialNumber(project.numbering, rowIndex)
    } else if (mappedCol && recordValues[mappedCol] !== undefined) {
      const val = String(recordValues[mappedCol]).trim()
      resolved[field.key] = val || field.defaultValue || ''
    } else if (field.fieldType === 'serial' && project.numbering.mode === 'auto') {
      resolved[field.key] = formatSerialNumber(project.numbering, rowIndex)
    } else {
      resolved[field.key] = field.defaultValue || ''
    }
  }
  return resolved
}

export async function renderCertificatePdfBytes(
  project: CertificateProject,
  template: CertificateTemplate,
  resolvedValues: Record<string, string>,
  batchCtx?: BatchRenderContext
): Promise<Uint8Array> {
  if (!batchCtx && !existsSync(template.filePath)) {
    throw new Error(`Template file not found: ${template.fileName}`)
  }

  const pdfDoc = await PDFDocument.create()
  pdfDoc.registerFontkit(fontkit)

  const templateBytes = batchCtx
    ? batchCtx.templateBytes
    : new Uint8Array(await fs.readFile(template.filePath))
  let page: PDFPage

  if (template.type === 'pdf') {
    const srcDoc = await PDFDocument.load(templateBytes)
    const [copied] = await pdfDoc.copyPages(srcDoc, [template.pageIndex || 0])
    page = pdfDoc.addPage(copied)
  } else {
    page = pdfDoc.addPage([template.width, template.height])
    const img =
      template.type === 'jpg'
        ? await pdfDoc.embedJpg(templateBytes)
        : await pdfDoc.embedPng(templateBytes)
    page.drawImage(img, {
      x: 0,
      y: 0,
      width: template.width,
      height: template.height
    })
  }

  const embeddedFonts = batchCtx
    ? await embedFontsFromCache(pdfDoc, batchCtx.cachedFonts)
    : await embedAllFonts(pdfDoc, [...getAppSettings().globalFonts, ...project.fonts])

  for (const field of project.fields) {
    if (!field.enabled) continue
    const text = resolvedValues[field.key] ?? field.defaultValue ?? ''
    if (!text) continue
    const font = pickFont(embeddedFonts, field)
    drawDynamicField(page, text, field, font)
  }

  return pdfDoc.save()
}

export async function generatePreviewPdf(
  req: SinglePreviewRequest
): Promise<SinglePreviewResult> {
  try {
    const project = await getProject(req.projectId)
    if (!project) return { success: false, error: 'Project not found' }

    const template =
      project.templates.find((t) => t.id === req.templateId) || project.templates[0]
    if (!template) return { success: false, error: 'No template selected' }

    const resolved = resolveRecordFieldValues(
      project,
      req.recordValues,
      req.mapping,
      req.rowIndex
    )
    const bytes = await renderCertificatePdfBytes(project, template, resolved)
    return {
      success: true,
      pdfBase64: Buffer.from(bytes).toString('base64')
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Preview generation failed'
    }
  }
}
