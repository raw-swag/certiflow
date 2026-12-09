import fs from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { performance } from 'perf_hooks'
import Module from 'node:module'

// Shim electron.app for headless Node.js benchmark execution
const origLoad = (Module as unknown as { _load: Function })._load
;(Module as unknown as { _load: Function })._load = function (
  request: string,
  parent: unknown,
  isMain: boolean
) {
  if (request === 'electron') {
    return { app: { isPackaged: false, getPath: () => tmpdir(), getAppPath: () => process.cwd() } }
  }
  return origLoad.call(this, request, parent, isMain)
}

import type { CertificateProject, CertificateTemplate } from '../src/shared/types'

async function main() {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const {
    createBatchRenderContext,
    renderCertificatePdfBytes
  } = require('../src/main/services/pdfGeneratorService')
  const outDir = join(tmpdir(), `certiflow-bench-${Date.now()}`)
  await fs.mkdir(outDir, { recursive: true })

  const templatePath = join(process.cwd(), 'resources', 'template', 'certificate-template.png')
  const template: CertificateTemplate = {
    id: 'bench-tpl',
    name: 'Bench Template',
    fileName: 'certificate-template.png',
    filePath: templatePath,
    type: 'png',
    pageIndex: 0,
    pageCount: 1,
    width: 842,
    height: 595,
    addedAt: new Date().toISOString()
  }

  const project: CertificateProject = {
    id: 'bench-proj',
    name: 'Benchmark Project',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    templates: [template],
    defaultTemplateId: template.id,
    fonts: [],
    fields: [
      {
        id: 'f1',
        key: 'name',
        label: 'Full Name',
        enabled: true,
        defaultValue: 'Participant Name',
        x: 421,
        y: 300,
        width: 500,
        fontSize: 28,
        fontFamily: 'playfair',
        fontWeight: 'bold',
        color: '#0F172A',
        align: 'center',
        lineHeight: 1.2,
        letterSpacing: 0,
        rotation: 0,
        overflowMode: 'shrink',
        maxLines: 1
      },
      {
        id: 'f2',
        key: 'cert_id',
        label: 'Certificate ID',
        enabled: true,
        defaultValue: 'CF-2026-0001',
        x: 421,
        y: 120,
        width: 300,
        fontSize: 12,
        fontFamily: 'inter',
        fontWeight: 'regular',
        color: '#475569',
        align: 'center',
        lineHeight: 1.2,
        letterSpacing: 0,
        rotation: 0,
        overflowMode: 'truncate',
        maxLines: 1
      }
    ],
    outputConfig: {
      outputFolder: outDir,
      filenamePattern: '{name}_{cert_id}.pdf',
      duplicateHandling: 'overwrite',
      exportCombinedPdf: false
    },
    emailConfig: {
      senderName: 'CertiFlow',
      senderEmail: '',
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
      smtpSecure: false,
      appPassword: '',
      subjectTemplate: '',
      bodyTemplate: '',
      delayBetweenEmailsMs: 1000
    },
    batches: []
  }

  const times: number[] = []
  const t0 = performance.now()
  const batchCtx = await createBatchRenderContext(project, template)
  for (let i = 0; i < 100; i++) {
    const start = performance.now()
    const bytes = await renderCertificatePdfBytes(
      project,
      template,
      {
        name: `Participant ${i + 1}`,
        cert_id: `CF-2026-${String(i + 1).padStart(4, '0')}`
      },
      batchCtx
    )
    await fs.writeFile(join(outDir, `cert_${i + 1}.pdf`), bytes)
    times.push(performance.now() - start)
  }
  const totalMs = performance.now() - t0
  const avgMs = times.reduce((a, b) => a + b, 0) / times.length
  const minMs = Math.min(...times)
  const maxMs = Math.max(...times)

  console.log(`100 PDFs generated in ${(totalMs / 1000).toFixed(2)}s`)
  console.log(`Avg: ${avgMs.toFixed(1)}ms | Min: ${minMs.toFixed(1)}ms | Max: ${maxMs.toFixed(1)}ms`)

  await fs.rm(outDir, { recursive: true, force: true })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
