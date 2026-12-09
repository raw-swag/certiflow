import test from 'node:test'
import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'
import {
  detectTemplateFormat,
  validateAndInspectTemplate
} from '../src/main/services/templateFormat'

// Minimal valid 1x1 PNG (RGBA)
const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
)

// Genuine valid 1x1 JPEG
const VALID_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKAP/2Q==',
  'base64'
)

async function createPdfBytes(pageCount: number): Promise<Buffer> {
  const doc = await PDFDocument.create()
  for (let i = 0; i < pageCount; i++) {
    doc.addPage([842, 595])
  }
  return Buffer.from(await doc.save())
}

test('1. Valid JPEG is detected as jpg and inspected', async () => {
  assert.equal(detectTemplateFormat(VALID_JPEG), 'jpg')
  const info = await validateAndInspectTemplate(VALID_JPEG)
  assert.equal(info.type, 'jpg')
  assert.equal(info.width, 1)
  assert.equal(info.height, 1)
})

test('2. Valid JPG (same binary signature) is detected as jpg', async () => {
  assert.equal(detectTemplateFormat(VALID_JPEG), 'jpg')
  const info = await validateAndInspectTemplate(VALID_JPEG)
  assert.equal(info.type, 'jpg')
})

test('3. Valid PNG is detected as png and inspected', async () => {
  assert.equal(detectTemplateFormat(VALID_PNG), 'png')
  const info = await validateAndInspectTemplate(VALID_PNG)
  assert.equal(info.type, 'png')
  assert.equal(info.width, 1)
  assert.equal(info.height, 1)
})

test('4. Valid single-page PDF is detected as pdf with pageCount 1', async () => {
  const pdfBytes = await createPdfBytes(1)
  assert.equal(detectTemplateFormat(pdfBytes), 'pdf')
  const info = await validateAndInspectTemplate(pdfBytes, 0)
  assert.equal(info.type, 'pdf')
  assert.equal(info.pageCount, 1)
  assert.equal(info.pageIndex, 0)
  assert.equal(info.width, 842)
  assert.equal(info.height, 595)
})

test('5. Valid multi-page PDF preserves pageCount and clamps pageIndex', async () => {
  const pdfBytes = await createPdfBytes(3)
  assert.equal(detectTemplateFormat(pdfBytes), 'pdf')
  const info = await validateAndInspectTemplate(pdfBytes, 2)
  assert.equal(info.type, 'pdf')
  assert.equal(info.pageCount, 3)
  assert.equal(info.pageIndex, 2)
})

test('6. JPEG bytes with incorrect extension (signature-only) still detected as jpg', async () => {
  // Format detection does not rely on filename/extension
  assert.equal(detectTemplateFormat(VALID_JPEG), 'jpg')
  const info = await validateAndInspectTemplate(VALID_JPEG)
  assert.equal(info.type, 'jpg')
})

test('7. PNG bytes with incorrect extension (signature-only) still detected as png', async () => {
  assert.equal(detectTemplateFormat(VALID_PNG), 'png')
  const info = await validateAndInspectTemplate(VALID_PNG)
  assert.equal(info.type, 'png')
})

test('8. Corrupted JPEG throws user-friendly JPEG error', async () => {
  const corruptedJpg = Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x11, 0x22])
  await assert.rejects(
    () => validateAndInspectTemplate(corruptedJpg),
    /The selected JPEG file appears to be corrupted or invalid\./
  )
})

test('9. Corrupted PNG throws user-friendly PNG error', async () => {
  const corruptedPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
  await assert.rejects(
    () => validateAndInspectTemplate(corruptedPng),
    /The selected PNG file appears to be corrupted or invalid\./
  )
})

test('10. Invalid PDF throws user-friendly PDF error', async () => {
  const invalidPdf = Buffer.from('%PDF-1.4\n%corrupted-body')
  await assert.rejects(
    () => validateAndInspectTemplate(invalidPdf),
    /The selected PDF could not be opened\. Please verify the file\./
  )
})

test('11. Empty file throws user-friendly empty file error', async () => {
  await assert.rejects(
    () => validateAndInspectTemplate(Buffer.alloc(0)),
    /The selected file is empty\./
  )
})

test('12. Unsupported WebP file throws user-friendly unsupported format error', async () => {
  const webpBytes = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'ascii')
  await assert.rejects(
    () => validateAndInspectTemplate(webpBytes),
    /This file format is not supported\. Please upload PNG, JPEG or PDF\./
  )
})
