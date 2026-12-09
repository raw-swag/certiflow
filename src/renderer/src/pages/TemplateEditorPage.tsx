import React, { useEffect, useRef, useState } from 'react'
import {
  Upload,
  Plus,
  Trash2,
  Copy,
  Eye,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  FileType,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Underline,
  X
} from 'lucide-react'
import toast from 'react-hot-toast'
import type {
  CertificateProject,
  CertificateTemplate,
  DynamicField,
  FontDefinition
} from '@shared/types'

interface TemplateEditorPageProps {
  project: CertificateProject
  globalFonts: FontDefinition[]
  onSaveProject: (updated: CertificateProject) => Promise<void>
  onNextStep: () => void
}

export const TemplateEditorPage: React.FC<TemplateEditorPageProps> = ({
  project,
  globalFonts,
  onSaveProject,
  onNextStep
}) => {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    project.defaultTemplateId || project.templates[0]?.id || null
  )
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(
    project.fields[0]?.id || null
  )
  const [templateDataUrl, setTemplateDataUrl] = useState<string>('')
  const [zoom, setZoom] = useState<number>(0.85)
  const [draggingFieldId, setDraggingFieldId] = useState<string | null>(null)
  const [dragOffset, setDragOffset] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 })
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null)
  const canvasRef = useRef<HTMLDivElement>(null)

  const activeTemplate: CertificateTemplate | undefined =
    project.templates.find((t) => t.id === selectedTemplateId) || project.templates[0]

  const selectedField: DynamicField | undefined = project.fields.find(
    (f) => f.id === selectedFieldId
  )

  const allFonts = [...globalFonts, ...project.fonts]

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!activeTemplate) {
        setTemplateDataUrl('')
        return
      }
      try {
        const url = await window.certStudio.readTemplateDataUrl(activeTemplate.filePath)
        if (!cancelled) setTemplateDataUrl(url)
      } catch {
        if (!cancelled) setTemplateDataUrl('')
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [activeTemplate?.id, activeTemplate?.filePath])

  const handleUploadTemplate = async () => {
    const filePath = await window.certStudio.pickTemplateFile()
    if (!filePath) return
    try {
      const tpl = await window.certStudio.addTemplateToProject(project.id, filePath, 0)
      const updated: CertificateProject = {
        ...project,
        templates: [...project.templates, tpl],
        defaultTemplateId: project.defaultTemplateId || tpl.id
      }
      await onSaveProject(updated)
      setSelectedTemplateId(tpl.id)
      toast.success(`Template "${tpl.name}" added`)
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Failed to add template'
      const clean = raw.replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/i, '')
      toast.error(clean || 'Failed to add template')
    }
  }

  const handleDeleteTemplate = async (tplId: string) => {
    const remaining = project.templates.filter((t) => t.id !== tplId)
    const updated: CertificateProject = {
      ...project,
      templates: remaining,
      defaultTemplateId:
        project.defaultTemplateId === tplId ? remaining[0]?.id || null : project.defaultTemplateId
    }
    await onSaveProject(updated)
    setSelectedTemplateId(updated.defaultTemplateId)
    toast.success('Template removed')
  }

  const handleAddField = async () => {
    const idx = project.fields.length + 1
    const newField: DynamicField = {
      id: `field-${Date.now()}`,
      key: `custom_field_${idx}`,
      label: `Custom Field ${idx}`,
      enabled: true,
      fieldType: 'text',
      required: false,
      defaultValue: `Sample Text ${idx}`,
      x: activeTemplate ? Math.round(activeTemplate.width / 2) : 421,
      y: activeTemplate ? Math.round(activeTemplate.height / 2) : 297,
      width: 300,
      height: 36,
      rotation: 0,
      fontFamily: allFonts[0]?.key || 'inter',
      fontSize: 18,
      fontWeight: 'normal',
      fontStyle: 'normal',
      underline: false,
      fontColor: '#0F172A',
      letterSpacing: 0,
      lineSpacing: 1.2,
      align: 'center',
      verticalAlign: 'middle',
      overflowMode: 'shrink',
      maxLines: 1
    }
    const updated = { ...project, fields: [...project.fields, newField] }
    await onSaveProject(updated)
    setSelectedFieldId(newField.id)
  }

  const updateField = (fieldId: string, patch: Partial<DynamicField>) => {
    const updatedFields = project.fields.map((f) =>
      f.id === fieldId ? { ...f, ...patch } : f
    )
    void onSaveProject({ ...project, fields: updatedFields })
  }

  const handleDeleteField = async (fieldId: string) => {
    const remaining = project.fields.filter((f) => f.id !== fieldId)
    await onSaveProject({ ...project, fields: remaining })
    if (selectedFieldId === fieldId) {
      setSelectedFieldId(remaining[0]?.id || null)
    }
  }

  const handleDuplicateField = async (field: DynamicField) => {
    const copy: DynamicField = {
      ...field,
      id: `field-${Date.now()}`,
      key: `${field.key}_copy`,
      label: `${field.label} (Copy)`,
      y: Math.max(20, field.y - 30)
    }
    await onSaveProject({ ...project, fields: [...project.fields, copy] })
    setSelectedFieldId(copy.id)
  }

  const handleUploadCustomFont = async () => {
    const regPath = await window.certStudio.pickFontFile()
    if (!regPath) return
    try {
      const fontDef = await window.certStudio.addFontToProject(project.id, '', regPath)
      const updated = { ...project, fonts: [...project.fonts, fontDef] }
      await onSaveProject(updated)
      if (selectedField) {
        updateField(selectedField.id, { fontFamily: fontDef.key })
      }
      toast.success(`Font "${fontDef.label}" added`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add font')
    }
  }

  const handleTestPreview = async () => {
    if (!activeTemplate) {
      toast.error('Upload a template first')
      return
    }
    const sampleValues: Record<string, string> = {}
    const mapping: Record<string, string> = {}
    project.fields.forEach((f) => {
      sampleValues[f.key] = f.defaultValue || f.label
      mapping[f.key] = f.key
    })
    const res = await window.certStudio.generatePreviewPdf({
      projectId: project.id,
      templateId: activeTemplate.id,
      recordValues: sampleValues,
      mapping,
      rowIndex: 0
    })
    if (res.success && res.pdfBase64) {
      setPreviewPdfUrl(`data:application/pdf;base64,${res.pdfBase64}`)
    } else {
      toast.error(res.error || 'Preview failed')
    }
  }

  // Canvas Dragging
  const handleMouseDownField = (e: React.MouseEvent, field: DynamicField) => {
    e.stopPropagation()
    setSelectedFieldId(field.id)
    if (!canvasRef.current || !activeTemplate) return
    const rect = canvasRef.current.getBoundingClientRect()
    const clickXPt = (e.clientX - rect.left) / zoom
    const clickYPt = activeTemplate.height - (e.clientY - rect.top) / zoom
    setDraggingFieldId(field.id)
    setDragOffset({ dx: clickXPt - field.x, dy: clickYPt - field.y })
  }

  const handleMouseMoveCanvas = (e: React.MouseEvent) => {
    if (!draggingFieldId || !canvasRef.current || !activeTemplate) return
    const rect = canvasRef.current.getBoundingClientRect()
    let newX = Math.round((e.clientX - rect.left) / zoom - dragOffset.dx)
    let newY = Math.round(
      activeTemplate.height - (e.clientY - rect.top) / zoom - dragOffset.dy
    )
    // Snap to horizontal center within 8pt
    const centerX = Math.round(activeTemplate.width / 2)
    if (Math.abs(newX - centerX) < 8) newX = centerX

    newX = Math.max(0, Math.min(activeTemplate.width, newX))
    newY = Math.max(0, Math.min(activeTemplate.height, newY))

    const updatedFields = project.fields.map((f) =>
      f.id === draggingFieldId ? { ...f, x: newX, y: newY } : f
    )
    void onSaveProject({ ...project, fields: updatedFields })
  }

  const handleMouseUpCanvas = () => {
    setDraggingFieldId(null)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Top Toolbar */}
      <div className="px-6 py-3.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleUploadTemplate}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium shadow-sm transition-colors"
          >
            <Upload className="w-4 h-4" />
            Upload Template
          </button>

          {project.templates.length > 0 && (
            <select
              value={activeTemplate?.id || ''}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              {project.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({Math.round(t.width)}×{Math.round(t.height)}pt)
                </option>
              ))}
            </select>
          )}

          {activeTemplate && (
            <button
              type="button"
              onClick={() => handleDeleteTemplate(activeTemplate.id)}
              title="Remove template"
              className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.1, +(z - 0.05).toFixed(2)))}
            disabled={zoom <= 0.1}
            aria-label="Zoom out"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-medium w-12 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1, +(z + 0.05).toFixed(2)))}
            disabled={zoom >= 1}
            aria-label="Zoom in"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleTestPreview}
            className="ml-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium"
          >
            <Eye className="w-4 h-4 text-sky-600" />
            Test PDF Preview
          </button>

          <button
            type="button"
            onClick={onNextStep}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-sm font-medium hover:opacity-90"
          >
            Next: Data & Mapping →
          </button>
        </div>
      </div>

      {/* Main 3-Column Editor */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: Fields List */}
        <div className="w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Dynamic Fields ({project.fields.length})
            </span>
            <button
              type="button"
              onClick={handleAddField}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-xs font-medium hover:bg-sky-100"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {project.fields.map((field) => (
              <div
                key={field.id}
                onClick={() => setSelectedFieldId(field.id)}
                className={`p-2.5 rounded-lg cursor-pointer border transition-colors flex items-center justify-between ${
                  selectedFieldId === field.id
                    ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-700'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate flex items-center gap-1.5">
                    {!field.enabled && (
                      <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
                    )}
                    {field.label}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    {`{{${field.key}}}`}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      void handleDuplicateField(field)
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700"
                    title="Duplicate"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      void handleDeleteField(field.id)
                    }}
                    className="p-1 text-slate-400 hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Center: Visual Canvas */}
        <div
          className="flex-1 bg-slate-100 dark:bg-slate-950 overflow-auto p-8 flex items-center justify-center"
          onMouseMove={handleMouseMoveCanvas}
          onMouseUp={handleMouseUpCanvas}
          onMouseLeave={handleMouseUpCanvas}
        >
          {!activeTemplate ? (
            <div className="text-center max-w-md p-8 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
              <Upload className="w-10 h-10 text-sky-500 mx-auto mb-3" />
              <h3 className="text-base font-semibold">Upload Your Certificate Template</h3>
              <p className="text-sm text-slate-500 mt-1 mb-4">
                Supports PNG, JPG, JPEG, and multi-page PDF. Your original design is preserved
                without distortion.
              </p>
              <button
                type="button"
                onClick={handleUploadTemplate}
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
              >
                Choose Template File
              </button>
            </div>
          ) : (
            <div
              ref={canvasRef}
              className="relative bg-white shadow-xl border border-slate-300 select-none shrink-0"
              style={{
                width: activeTemplate.width * zoom,
                height: activeTemplate.height * zoom
              }}
            >
              {activeTemplate.type === 'pdf' ? (
                <div className="w-full h-full flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
                  <div className="text-center">
                    <FileType className="w-10 h-10 mx-auto mb-2 text-sky-600" />
                    <div>PDF Template: {activeTemplate.fileName}</div>
                    <div className="text-xs mt-1">
                      Page {activeTemplate.pageIndex + 1} of {activeTemplate.pageCount} (
                      {Math.round(activeTemplate.width)}×{Math.round(activeTemplate.height)}pt)
                    </div>
                    <div className="text-xs text-sky-600 mt-2">
                      Click &quot;Test PDF Preview&quot; to inspect exact PDF rendering
                    </div>
                  </div>
                </div>
              ) : (
                templateDataUrl && (
                  <img
                    src={templateDataUrl}
                    alt={activeTemplate.name}
                    draggable={false}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                )
              )}

              {/* Center Guide Line */}
              <div
                className="absolute top-0 bottom-0 border-l border-dashed border-sky-400/40 pointer-events-none"
                style={{ left: '50%' }}
              />

              {/* Dynamic Fields Overlay */}
              {project.fields
                .filter((f) => f.enabled)
                .map((field) => {
                  const isSelected = field.id === selectedFieldId
                  const leftPx = field.x * zoom
                  const topPx = (activeTemplate.height - field.y) * zoom
                  const translateX =
                    field.align === 'center'
                      ? '-50%'
                      : field.align === 'right'
                        ? '-100%'
                        : '0%'

                  return (
                    <div
                      key={field.id}
                      onMouseDown={(e) => handleMouseDownField(e, field)}
                      style={{
                        position: 'absolute',
                        left: leftPx,
                        top: topPx,
                        transform: `translate(${translateX}, -75%) rotate(${field.rotation || 0}deg)`,
                        fontSize: `${field.fontSize * zoom}px`,
                        fontWeight: field.fontWeight,
                        fontStyle: field.fontStyle,
                        textDecoration: field.underline ? 'underline' : 'none',
                        color: field.fontColor,
                        letterSpacing: `${(field.letterSpacing || 0) * zoom}px`,
                        minWidth: `${Math.max(40, field.width * zoom * 0.4)}px`,
                        textAlign: field.align,
                        cursor: 'move',
                        whiteSpace: 'nowrap'
                      }}
                      className={`px-1.5 py-0.5 rounded border transition-shadow ${
                        isSelected
                          ? 'border-sky-500 bg-sky-500/10 ring-2 ring-sky-400/40'
                          : 'border-dashed border-slate-400/60 hover:border-sky-400'
                      }`}
                    >
                      {field.defaultValue || `{{${field.key}}}`}
                    </div>
                  )
                })}
            </div>
          )}
        </div>

        {/* Right: Field Inspector */}
        <div className="w-80 shrink-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 overflow-y-auto p-4">
          {!selectedField ? (
            <div className="text-sm text-slate-500 text-center mt-10">
              Select a field to edit its properties
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Field Properties</h3>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={selectedField.enabled}
                    onChange={(e) =>
                      updateField(selectedField.id, { enabled: e.target.checked })
                    }
                  />
                  Enabled
                </label>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Label
                  </label>
                  <input
                    type="text"
                    value={selectedField.label}
                    onChange={(e) =>
                      updateField(selectedField.id, { label: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Placeholder Key
                    </label>
                    <input
                      type="text"
                      value={selectedField.key}
                      onChange={(e) =>
                        updateField(selectedField.id, {
                          key: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_')
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-transparent text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Field Type
                    </label>
                    <select
                      value={selectedField.fieldType}
                      onChange={(e) =>
                        updateField(selectedField.id, {
                          fieldType: e.target.value as DynamicField['fieldType']
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    >
                      <option value="text">Text</option>
                      <option value="serial">Serial / ID</option>
                      <option value="date">Date</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Default / Sample Value
                  </label>
                  <input
                    type="text"
                    value={selectedField.defaultValue}
                    onChange={(e) =>
                      updateField(selectedField.id, { defaultValue: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                  />
                </div>
              </div>

              <hr className="border-slate-200 dark:border-slate-800" />

              {/* Position */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Position (PDF Points)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500">X</label>
                    <input
                      type="number"
                      value={selectedField.x}
                      onChange={(e) =>
                        updateField(selectedField.id, { x: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">Y (from bottom)</label>
                    <input
                      type="number"
                      value={selectedField.y}
                      onChange={(e) =>
                        updateField(selectedField.id, { y: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">Max Width</label>
                    <input
                      type="number"
                      value={selectedField.width}
                      onChange={(e) =>
                        updateField(selectedField.id, { width: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">Rotation (°)</label>
                    <input
                      type="number"
                      value={selectedField.rotation}
                      onChange={(e) =>
                        updateField(selectedField.id, { rotation: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                </div>
              </div>

              <hr className="border-slate-200 dark:border-slate-800" />

              {/* Typography */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Typography
                  </span>
                  <button
                    type="button"
                    onClick={handleUploadCustomFont}
                    className="text-xs text-sky-600 hover:underline font-medium"
                  >
                    + Custom Font
                  </button>
                </div>

                <select
                  value={selectedField.fontFamily}
                  onChange={(e) =>
                    updateField(selectedField.id, { fontFamily: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  {allFonts.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500">Size (pt)</label>
                    <input
                      type="number"
                      min={6}
                      max={140}
                      value={selectedField.fontSize}
                      onChange={(e) =>
                        updateField(selectedField.id, { fontSize: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500">Color</label>
                    <input
                      type="color"
                      value={selectedField.fontColor}
                      onChange={(e) =>
                        updateField(selectedField.id, { fontColor: e.target.value })
                      }
                      className="w-full h-8 p-0.5 rounded border border-slate-300 dark:border-slate-700 bg-transparent"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex rounded-md border border-slate-300 dark:border-slate-700 overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        updateField(selectedField.id, {
                          fontWeight: selectedField.fontWeight === 'bold' ? 'normal' : 'bold'
                        })
                      }
                      className={`p-1.5 ${
                        selectedField.fontWeight === 'bold'
                          ? 'bg-sky-600 text-white'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Bold className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateField(selectedField.id, {
                          fontStyle: selectedField.fontStyle === 'italic' ? 'normal' : 'italic'
                        })
                      }
                      className={`p-1.5 ${
                        selectedField.fontStyle === 'italic'
                          ? 'bg-sky-600 text-white'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Italic className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateField(selectedField.id, { underline: !selectedField.underline })
                      }
                      className={`p-1.5 ${
                        selectedField.underline
                          ? 'bg-sky-600 text-white'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Underline className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex rounded-md border border-slate-300 dark:border-slate-700 overflow-hidden">
                    {(['left', 'center', 'right'] as const).map((al) => {
                      const Icon =
                        al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight
                      return (
                        <button
                          key={al}
                          type="button"
                          onClick={() => updateField(selectedField.id, { align: al })}
                          className={`p-1.5 ${
                            selectedField.align === al
                              ? 'bg-sky-600 text-white'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Long Text Overflow
                  </label>
                  <select
                    value={selectedField.overflowMode}
                    onChange={(e) =>
                      updateField(selectedField.id, {
                        overflowMode: e.target.value as DynamicField['overflowMode']
                      })
                    }
                    className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="shrink">Auto-shrink font size</option>
                    <option value="wrap">Wrap to multiple lines</option>
                    <option value="truncate">Truncate with ...</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live PDF Preview Modal */}
      {previewPdfUrl && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Live PDF Preview (Sample Data)
              </div>
              <button
                type="button"
                onClick={() => setPreviewPdfUrl(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <iframe src={previewPdfUrl} className="flex-1 w-full border-0" title="PDF Preview" />
          </div>
        </div>
      )}
    </div>
  )
}
