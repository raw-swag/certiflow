import fs from 'fs'
import path from 'path'
import assert from 'node:assert/strict'
import Module from 'node:module'

// Isolate electron-store settings from the user's real AppData directory
process.env.APPDATA = path.resolve(__dirname, '../test-output/.appdata')

// Shim electron.app for headless Node.js test execution
const origLoad = (Module as unknown as { _load: Function })._load
;(Module as unknown as { _load: Function })._load = function (
  request: string,
  parent: unknown,
  isMain: boolean
) {
  if (request === 'electron') {
    return {
      app: {
        isPackaged: false,
        getPath: () => path.resolve(__dirname, '..'),
        getAppPath: () => path.resolve(__dirname, '..')
      },
      safeStorage: { isEncryptionAvailable: () => false }
    }
  }
  return origLoad.apply(this, [request, parent, isMain])
}

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { renderCertificatePdfBytes } = require('../src/main/services/pdfGeneratorService')
import { createDefaultFields } from '../src/shared/defaults'
import type { CertificateTemplate, FontDefinition } from '../src/shared/types'

const root = path.resolve(__dirname, '..')

async function main() {
  const outDir = path.join(root, 'test-output')
  fs.mkdirSync(outDir, { recursive: true })

  const template: CertificateTemplate = {
    id: 'test-tpl',
    name: 'Bundled Template',
    fileName: 'certificate-template.png',
    filePath: path.join(root, 'resources/template/certificate-template.png'),
    type: 'png',
    pageIndex: 0,
    pageCount: 1,
    width: 841.89,
    height: 595.28,
    addedAt: new Date().toISOString()
  }

  const fonts: FontDefinition[] = [
    {
      key: 'playfair',
      label: 'Playfair Display',
      regularPath: path.join(root, 'resources/fonts/PlayfairDisplay-Regular.ttf'),
      boldPath: path.join(root, 'resources/fonts/PlayfairDisplay-Bold.ttf')
    },
    {
      key: 'inter',
      label: 'Inter',
      regularPath: path.join(root, 'resources/fonts/Inter-Regular.ttf'),
      boldPath: path.join(root, 'resources/fonts/Inter-Bold.ttf')
    }
  ]

  const fields = createDefaultFields(template.width, template.height)
  const project = {
    id: 'test-proj',
    name: 'Test Project',
    description: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    archived: false,
    templates: [template],
    defaultTemplateId: template.id,
    fields,
    fonts,
    numbering: {
      mode: 'auto' as const,
      prefix: 'CF',
      suffix: '',
      startNumber: 1,
      digits: 4,
      year: '2026',
      separator: '-',
      counterScope: 'batch' as const,
      currentCounter: 1
    },
    output: {
      outputFolder: outDir,
      filenamePattern: '{{name}}',
      duplicateHandling: 'overwrite' as const,
      generateCombinedPdf: false,
      includeInvalidRecords: false
    },
    savedMapping: {},
    batches: []
  }

  const bytes = await renderCertificatePdfBytes(project, template, {
    name: 'Aarav Sharma',
    certificate_id: 'CF-2026-0001'
  })

  const outPath = path.join(outDir, 'Aarav_Sharma_Test.pdf')
  fs.writeFileSync(outPath, bytes)

  const pdfText = Buffer.from(bytes).toString('latin1')
  assert.ok(pdfText.startsWith('%PDF-'), 'Output must be a valid PDF')
  assert.equal(pdfText.includes('CertiFlow'), false, 'PDF must not contain CertiFlow branding')
  assert.equal(pdfText.includes('Saugat'), false, 'PDF must not contain creator attribution')

  console.log(`PDF generated and verified clean: ${outPath} (${bytes.length} bytes)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
