import { PDFDocument } from 'pdf-lib'

export type DetectedTemplateFormat = 'png' | 'jpg' | 'pdf'

export function detectTemplateFormat(bytes: Buffer | Uint8Array): DetectedTemplateFormat {
  if (!bytes || bytes.length === 0) {
    throw new Error('The selected file is empty.')
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg'
  }

  // PNG: 89 50 4E 47
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'png'
  }

  // PDF: %PDF-
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return 'pdf'
  }

  throw new Error('This file format is not supported. Please upload PNG, JPEG or PDF.')
}

export async function validateAndInspectTemplate(
  bytes: Buffer | Uint8Array,
  pageIndex = 0
): Promise<{
  type: DetectedTemplateFormat
  width: number
  height: number
  pageCount: number
  pageIndex: number
}> {
  const type = detectTemplateFormat(bytes)
  // Copy into a fresh Uint8Array so byteOffset === 0 (pdf-lib's JpegEmbedder reads imageData.buffer directly)
  const cleanBytes = new Uint8Array(bytes)
  let width = 842
  let height = 595
  let pageCount = 1
  let resolvedPageIndex = 0

  if (type === 'pdf') {
    try {
      const pdfDoc = await PDFDocument.load(cleanBytes)
      pageCount = pdfDoc.getPageCount()
      if (pageCount < 1) {
        throw new Error('PDF has no pages')
      }
      resolvedPageIndex = Math.min(Math.max(0, pageIndex), pageCount - 1)
      const page = pdfDoc.getPage(resolvedPageIndex)
      const size = page.getSize()
      width = size.width
      height = size.height
    } catch (err) {
      console.error('[templateService] Invalid PDF template:', err)
      throw new Error('The selected PDF could not be opened. Please verify the file.')
    }
  } else if (type === 'jpg') {
    try {
      const tempDoc = await PDFDocument.create()
      const img = await tempDoc.embedJpg(cleanBytes)
      width = img.width
      height = img.height
    } catch (err) {
      console.error('[templateService] Invalid JPEG template:', err)
      throw new Error('The selected JPEG file appears to be corrupted or invalid.')
    }
  } else {
    try {
      const tempDoc = await PDFDocument.create()
      const img = await tempDoc.embedPng(cleanBytes)
      width = img.width
      height = img.height
    } catch (err) {
      console.error('[templateService] Invalid PNG template:', err)
      throw new Error('The selected PNG file appears to be corrupted or invalid.')
    }
  }

  return { type, width, height, pageCount, pageIndex: resolvedPageIndex }
}
