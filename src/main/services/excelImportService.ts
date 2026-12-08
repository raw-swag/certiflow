import { dialog } from 'electron'
import * as XLSX from 'xlsx'
import { basename } from 'path'
import type { ParsedSpreadsheetResult } from '@shared/types'

export async function pickSpreadsheetFile(): Promise<string | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Import Excel or CSV File',
    filters: [
      { name: 'Spreadsheets', extensions: ['xlsx', 'xls', 'csv'] }
    ],
    properties: ['openFile']
  })
  if (canceled || filePaths.length === 0) return null
  return filePaths[0]
}

export function parseSpreadsheet(
  filePath: string,
  sheetName?: string,
  headerRowIndex = 0
): ParsedSpreadsheetResult {
  const workbook = XLSX.readFile(filePath, {
    type: 'file',
    cellDates: true,
    raw: false
  })

  const sheetNames = workbook.SheetNames
  if (sheetNames.length === 0) {
    throw new Error('The selected file contains no worksheets.')
  }

  const selectedSheet =
    sheetName && sheetNames.includes(sheetName) ? sheetName : sheetNames[0]
  const worksheet = workbook.Sheets[selectedSheet]

  // Convert to 2D array so we can support arbitrary headerRowIndex
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    defval: '',
    blankrows: false
  })

  if (matrix.length === 0) {
    return {
      filePath,
      fileName: basename(filePath),
      sheetNames,
      selectedSheet,
      headerRowIndex: 0,
      columns: [],
      rows: [],
      totalRows: 0
    }
  }

  const safeHeaderIdx = Math.min(Math.max(0, headerRowIndex), matrix.length - 1)
  const rawHeaders = matrix[safeHeaderIdx] || []
  const columns = rawHeaders.map((cell, idx) => {
    const val = String(cell ?? '').trim()
    return val || `Column ${idx + 1}`
  })

  const dataRows = matrix.slice(safeHeaderIdx + 1)
  const rows: Array<Record<string, string>> = []

  for (const rowArr of dataRows) {
    const record: Record<string, string> = {}
    let hasAnyValue = false
    for (let i = 0; i < columns.length; i++) {
      const val = String(rowArr[i] ?? '').trim()
      if (val.length > 0) hasAnyValue = true
      record[columns[i]] = val
    }
    if (hasAnyValue) {
      rows.push(record)
    }
  }

  return {
    filePath,
    fileName: basename(filePath),
    sheetNames,
    selectedSheet,
    headerRowIndex: safeHeaderIdx,
    columns,
    rows,
    totalRows: rows.length
  }
}
