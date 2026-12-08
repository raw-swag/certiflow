import React, { useState } from 'react'
import {
  FileSpreadsheet,
  ClipboardPaste,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ArrowRight
} from 'lucide-react'
import toast from 'react-hot-toast'
import type {
  CertificateProject,
  DataRecord,
  ParsedSpreadsheetResult
} from '@shared/types'

interface DataImportPageProps {
  project: CertificateProject
  records: DataRecord[]
  columns: string[]
  mapping: Record<string, string>
  sourceType: 'excel' | 'csv' | 'paste-list' | 'paste-structured'
  onUpdateData: (data: {
    records: DataRecord[]
    columns: string[]
    mapping: Record<string, string>
    sourceType: 'excel' | 'csv' | 'paste-list' | 'paste-structured'
  }) => void
  onSaveProject: (updated: CertificateProject) => Promise<void>
  onNextStep: () => void
}

function validateRecords(
  rows: DataRecord[],
  project: CertificateProject,
  mapping: Record<string, string>
): DataRecord[] {
  const requiredFields = project.fields.filter((f) => f.enabled && f.required)
  return rows.map((row) => {
    const errors: string[] = []
    for (const field of requiredFields) {
      const col = mapping[field.key]
      if (col === '__auto_serial__') continue
      const val = col ? row.values[col] : field.defaultValue
      if (!val || !val.trim()) {
        errors.push(`Missing ${field.label}`)
      }
    }
    return { ...row, errors }
  })
}

export const DataImportPage: React.FC<DataImportPageProps> = ({
  project,
  records,
  columns,
  mapping,
  sourceType,
  onUpdateData,
  onSaveProject,
  onNextStep
}) => {
  const [tab, setTab] = useState<'excel' | 'paste'>('excel')
  const [sheetMeta, setSheetMeta] = useState<ParsedSpreadsheetResult | null>(null)
  const [pasteMode, setPasteMode] = useState<'simple' | 'structured'>('simple')
  const [pasteText, setPasteText] = useState('')
  const [simpleTargetField, setSimpleTargetField] = useState(
    project.fields[0]?.key || 'name'
  )

  const autoMapColumns = (cols: string[]): Record<string, string> => {
    const next: Record<string, string> = { ...project.savedMapping }
    for (const field of project.fields) {
      if (next[field.key] && cols.includes(next[field.key])) continue
      if (field.fieldType === 'serial' && project.numbering.mode === 'auto') {
        next[field.key] = '__auto_serial__'
        continue
      }
      const match = cols.find(
        (c) =>
          c.toLowerCase() === field.key.toLowerCase() ||
          c.toLowerCase() === field.label.toLowerCase() ||
          c.toLowerCase().includes(field.key.toLowerCase())
      )
      if (match) next[field.key] = match
    }
    return next
  }

  const handlePickExcel = async () => {
    const filePath = await window.certStudio.pickSpreadsheetFile()
    if (!filePath) return
    try {
      const parsed = await window.certStudio.parseSpreadsheet(filePath)
      setSheetMeta(parsed)
      const nextMapping = autoMapColumns(parsed.columns)
      const rawRecords: DataRecord[] = parsed.rows.map((values, idx) => ({
        id: `row-${Date.now()}-${idx}`,
        rowIndex: idx,
        values,
        selected: true,
        errors: []
      }))
      const validated = validateRecords(rawRecords, project, nextMapping)
      onUpdateData({
        records: validated,
        columns: parsed.columns,
        mapping: nextMapping,
        sourceType: filePath.toLowerCase().endsWith('.csv') ? 'csv' : 'excel'
      })
      toast.success(`Imported ${validated.length} records from ${parsed.fileName}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to parse file')
    }
  }

  const handleChangeSheetOrHeader = async (sheetName: string, headerIdx: number) => {
    if (!sheetMeta) return
    try {
      const parsed = await window.certStudio.parseSpreadsheet(
        sheetMeta.filePath,
        sheetName,
        headerIdx
      )
      setSheetMeta(parsed)
      const nextMapping = autoMapColumns(parsed.columns)
      const rawRecords: DataRecord[] = parsed.rows.map((values, idx) => ({
        id: `row-${Date.now()}-${idx}`,
        rowIndex: idx,
        values,
        selected: true,
        errors: []
      }))
      onUpdateData({
        records: validateRecords(rawRecords, project, nextMapping),
        columns: parsed.columns,
        mapping: nextMapping,
        sourceType
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to re-parse sheet')
    }
  }

  const handleParsePaste = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)

    if (lines.length === 0) {
      toast.error('Paste some data first')
      return
    }

    if (pasteMode === 'simple') {
      const cols = [simpleTargetField]
      const nextMapping = { ...mapping, [simpleTargetField]: simpleTargetField }
      const rawRecords: DataRecord[] = lines.map((line, idx) => ({
        id: `paste-${Date.now()}-${idx}`,
        rowIndex: idx,
        values: { [simpleTargetField]: line },
        selected: true,
        errors: []
      }))
      onUpdateData({
        records: validateRecords(rawRecords, project, nextMapping),
        columns: cols,
        mapping: nextMapping,
        sourceType: 'paste-list'
      })
      toast.success(`Parsed ${lines.length} records`)
    } else {
      const delimiter = lines[0].includes('\t') ? '\t' : ','
      const cols = lines[0].split(delimiter).map((c, i) => c.trim() || `Column ${i + 1}`)
      const nextMapping = autoMapColumns(cols)
      const rawRecords: DataRecord[] = lines.slice(1).map((line, idx) => {
        const parts = line.split(delimiter)
        const values: Record<string, string> = {}
        cols.forEach((c, i) => {
          values[c] = (parts[i] ?? '').trim()
        })
        return {
          id: `paste-${Date.now()}-${idx}`,
          rowIndex: idx,
          values,
          selected: true,
          errors: []
        }
      })
      onUpdateData({
        records: validateRecords(rawRecords, project, nextMapping),
        columns: cols,
        mapping: nextMapping,
        sourceType: 'paste-structured'
      })
      toast.success(`Parsed ${rawRecords.length} structured records`)
    }
  }

  const handleMappingChange = (fieldKey: string, colValue: string) => {
    const nextMapping = { ...mapping, [fieldKey]: colValue }
    const validated = validateRecords(records, project, nextMapping)
    onUpdateData({ records: validated, columns, mapping: nextMapping, sourceType })
    void onSaveProject({ ...project, savedMapping: nextMapping })
  }

  const handleCellEdit = (rowId: string, col: string, value: string) => {
    const updated = records.map((r) =>
      r.id === rowId ? { ...r, values: { ...r.values, [col]: value } } : r
    )
    onUpdateData({
      records: validateRecords(updated, project, mapping),
      columns,
      mapping,
      sourceType
    })
  }

  const handleAddEmptyRow = () => {
    const values: Record<string, string> = {}
    columns.forEach((c) => (values[c] = ''))
    const newRow: DataRecord = {
      id: `row-${Date.now()}`,
      rowIndex: records.length,
      values,
      selected: true,
      errors: []
    }
    onUpdateData({
      records: validateRecords([...records, newRow], project, mapping),
      columns,
      mapping,
      sourceType
    })
  }

  const validCount = records.filter((r) => r.errors.length === 0).length
  const invalidCount = records.length - validCount

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Data Import & Column Mapping</h1>
          <p className="text-sm text-slate-500">
            Import an Excel/CSV file or paste names directly, then map columns to your
            certificate fields.
          </p>
        </div>
        <button
          type="button"
          disabled={records.length === 0}
          onClick={onNextStep}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-sm font-medium"
        >
          Next: Preview & Generate
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Source Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex gap-2 mb-4">
          <button
            type="button"
            onClick={() => setTab('excel')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${
              tab === 'excel'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Excel / CSV File
          </button>
          <button
            type="button"
            onClick={() => setTab('paste')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${
              tab === 'paste'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <ClipboardPaste className="w-4 h-4" />
            Bulk Paste Mode
          </button>
        </div>

        {tab === 'excel' ? (
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handlePickExcel}
              className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-medium hover:opacity-90"
            >
              Choose .xlsx / .xls / .csv File
            </button>

            {sheetMeta && (
              <>
                <div className="text-sm text-slate-600 dark:text-slate-300">
                  File: <span className="font-semibold">{sheetMeta.fileName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500">Worksheet:</label>
                  <select
                    value={sheetMeta.selectedSheet}
                    onChange={(e) =>
                      handleChangeSheetOrHeader(e.target.value, sheetMeta.headerRowIndex)
                    }
                    className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  >
                    {sheetMeta.sheetNames.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500">Header Row:</label>
                  <input
                    type="number"
                    min={1}
                    value={sheetMeta.headerRowIndex + 1}
                    onChange={(e) =>
                      handleChangeSheetOrHeader(
                        sheetMeta.selectedSheet,
                        Math.max(0, Number(e.target.value) - 1)
                      )
                    }
                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  checked={pasteMode === 'simple'}
                  onChange={() => setPasteMode('simple')}
                />
                Mode A: Simple List (one name per line)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  checked={pasteMode === 'structured'}
                  onChange={() => setPasteMode('structured')}
                />
                Mode B: Structured Data (TSV / CSV with headers)
              </label>

              {pasteMode === 'simple' && (
                <select
                  value={simpleTargetField}
                  onChange={(e) => setSimpleTargetField(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {project.fields.map((f) => (
                    <option key={f.key} value={f.key}>
                      Map lines to: {f.label} ({`{{${f.key}}}`})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <textarea
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={
                pasteMode === 'simple'
                  ? 'Rahul Sharma\nPriya Singh\nAman Kumar'
                  : 'Name\tCertificate ID\tEvent\nRahul Sharma\tCERT-001\tHackathon'
              }
              className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent text-sm font-mono"
            />
            <button
              type="button"
              onClick={handleParsePaste}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-medium"
            >
              Parse Pasted Data
            </button>
          </div>
        )}
      </div>

      {/* Column Mapping */}
      {columns.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3">
            Map Columns to Certificate Fields
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {project.fields
              .filter((f) => f.enabled)
              .map((field) => (
                <div
                  key={field.id}
                  className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{field.label}</span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {`{{${field.key}}}`}
                    </span>
                  </div>
                  <select
                    value={mapping[field.key] || ''}
                    onChange={(e) => handleMappingChange(field.key, e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  >
                    <option value="">-- Use Default ({field.defaultValue || 'Empty'}) --</option>
                    {field.fieldType === 'serial' && (
                      <option value="__auto_serial__">-- Auto-Generate Serial ID --</option>
                    )}
                    {columns.map((col) => (
                      <option key={col} value={col}>
                        Column: {col}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Records Preview & Editor */}
      {records.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-sm">
              <span className="font-semibold">{records.length} Total Records</span>
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <CheckCircle2 className="w-4 h-4" /> {validCount} Valid
              </span>
              {invalidCount > 0 && (
                <span className="inline-flex items-center gap-1 text-amber-600">
                  <AlertTriangle className="w-4 h-4" /> {invalidCount} Warnings
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateData({ records: [], columns: [], mapping: {}, sourceType })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear Data
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs uppercase text-slate-500 sticky top-0">
                <tr>
                  <th className="px-3 py-2.5 w-10">#</th>
                  {columns.map((col) => (
                    <th key={col} className="px-3 py-2.5">
                      {col}
                    </th>
                  ))}
                  <th className="px-3 py-2.5 w-16">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {records.slice(0, 200).map((row, idx) => (
                  <tr
                    key={row.id}
                    className={
                      row.errors.length > 0 ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                    }
                  >
                    <td className="px-3 py-2 text-xs text-slate-400">{idx + 1}</td>
                    {columns.map((col) => (
                      <td key={col} className="px-3 py-1.5">
                        <input
                          type="text"
                          value={row.values[col] || ''}
                          onChange={(e) => handleCellEdit(row.id, col, e.target.value)}
                          className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-300 focus:border-sky-500 bg-transparent text-sm outline-none"
                        />
                      </td>
                    ))}
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateData({
                            records: records.filter((r) => r.id !== row.id),
                            columns,
                            mapping,
                            sourceType
                          })
                        }
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {records.length > 200 && (
              <div className="p-3 text-center text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/40">
                Showing first 200 of {records.length} records in table. All {records.length}{' '}
                records will be generated.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
