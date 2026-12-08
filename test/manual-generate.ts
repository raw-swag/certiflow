import fs from 'fs'
import path from 'path'
import { generateCertificatePdf, toFileName } from '../src/main/services/pdfGenerator'
import type { CertificateSettings } from '../src/shared/types'

const root = path.resolve(__dirname, '..')

const A4_LANDSCAPE = { width: 841.89, height: 595.28 }

const settings: CertificateSettings = {
  templatePath: path.join(root, 'resources/template/certificate-template.png'),
  outputFolder: path.join(root, 'test-output'),
  pageSize: A4_LANDSCAPE,
  studentName: {
    x: A4_LANDSCAPE.width / 2,
    y: 330,
    fontSize: 26,
    fontFamily: 'playfair',
    fontWeight: 'bold',
    fontColor: '#0F172A',
    align: 'center',
    letterSpacing: 0.5
  },
  certificateId: {
    x: A4_LANDSCAPE.width / 2,
    y: 172,
    fontSize: 13,
    fontFamily: 'playfair',
    fontWeight: 'normal',
    fontColor: '#1E293B',
    align: 'center'
  },
  fonts: [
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
  ],
  theme: 'system',
  overwriteExisting: true
}

async function main() {
  fs.mkdirSync(settings.outputFolder, { recursive: true })

  const input = { studentName: 'Suprem Timsina', certificateId: 'LA-PYB-2026-0001' }
  const bytes = await generateCertificatePdf({ input, settings })

  const fileName = `${toFileName(input.studentName)}.pdf`
  const outPath = path.join(settings.outputFolder, fileName)
  fs.writeFileSync(outPath, bytes)

  console.log('Generated:', outPath, `(${bytes.length} bytes)`)
}

main().catch((err) => {
  console.error('FAILED:', err)
  process.exit(1)
})
