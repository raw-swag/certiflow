import type {
  CertificateProject,
  DynamicField,
  NumberingConfig,
  OutputConfig
} from './types'

export function createDefaultNumbering(): NumberingConfig {
  return {
    mode: 'auto',
    prefix: 'CERT',
    suffix: '',
    startNumber: 1,
    digits: 4,
    year: new Date().getFullYear().toString(),
    separator: '-',
    counterScope: 'project',
    currentCounter: 1
  }
}

export function createDefaultOutput(defaultFolder: string): OutputConfig {
  return {
    outputFolder: defaultFolder,
    filenamePattern: '{{name}}_{{certificate_id}}',
    duplicateHandling: 'rename',
    generateCombinedPdf: false,
    includeInvalidRecords: false
  }
}

export function createDefaultFields(): DynamicField[] {
  return [
    {
      id: 'field-name',
      key: 'name',
      label: 'Recipient Name',
      enabled: true,
      fieldType: 'text',
      required: true,
      defaultValue: 'Participant Name',
      x: 421,
      y: 300,
      width: 500,
      height: 50,
      rotation: 0,
      fontFamily: 'playfair',
      fontSize: 32,
      fontWeight: 'bold',
      fontStyle: 'normal',
      underline: false,
      fontColor: '#0F172A',
      letterSpacing: 0,
      lineSpacing: 1.2,
      align: 'center',
      verticalAlign: 'middle',
      overflowMode: 'shrink',
      maxLines: 1
    },
    {
      id: 'field-cert-id',
      key: 'certificate_id',
      label: 'Certificate ID',
      enabled: true,
      fieldType: 'serial',
      required: false,
      defaultValue: 'CERT-2026-0001',
      x: 421,
      y: 120,
      width: 260,
      height: 24,
      rotation: 0,
      fontFamily: 'inter',
      fontSize: 12,
      fontWeight: 'normal',
      fontStyle: 'normal',
      underline: false,
      fontColor: '#475569',
      letterSpacing: 0.5,
      lineSpacing: 1.2,
      align: 'center',
      verticalAlign: 'middle',
      overflowMode: 'shrink',
      maxLines: 1
    }
  ]
}

export function formatSerialNumber(
  numbering: NumberingConfig,
  indexOffset: number
): string {
  const num = numbering.startNumber + indexOffset
  const padded = String(num).padStart(Math.max(1, numbering.digits), '0')
  const parts = [numbering.prefix, numbering.year, padded, numbering.suffix].filter(
    (p) => p && p.trim().length > 0
  )
  return parts.join(numbering.separator || '-')
}

export function createNewProjectObject(
  id: string,
  name: string,
  description: string,
  defaultOutputFolder: string
): CertificateProject {
  const now = new Date().toISOString()
  return {
    id,
    name: name.trim() || 'Untitled Project',
    description: description.trim(),
    createdAt: now,
    updatedAt: now,
    archived: false,
    templates: [],
    defaultTemplateId: null,
    fields: createDefaultFields(),
    fonts: [],
    numbering: createDefaultNumbering(),
    output: createDefaultOutput(defaultOutputFolder),
    savedMapping: {},
    batches: []
  }
}
