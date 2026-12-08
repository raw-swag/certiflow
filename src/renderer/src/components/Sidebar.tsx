import React from 'react'
import {
  LayoutDashboard,
  FolderKanban,
  PenTool,
  Table2,
  Zap,
  Mail,
  History,
  Settings,
  Award
} from 'lucide-react'
import type { CertificateProject } from '@shared/types'
import type { NavPage } from '../types/ui'

interface SidebarProps {
  activePage: NavPage
  onNavigate: (page: NavPage) => void
  activeProject: CertificateProject | null
  recordCount: number
}

const NAV_ITEMS: Array<{
  id: NavPage
  label: string
  icon: React.FC<{ className?: string }>
  requiresProject?: boolean
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'My Projects', icon: FolderKanban },
  { id: 'editor', label: 'Template & Fields', icon: PenTool, requiresProject: true },
  { id: 'data', label: 'Data & Mapping', icon: Table2, requiresProject: true },
  { id: 'generate', label: 'Bulk Generator', icon: Zap, requiresProject: true },
  { id: 'email', label: 'Email Automation', icon: Mail, requiresProject: true },
  { id: 'history', label: 'Batch History', icon: History, requiresProject: true },
  { id: 'settings', label: 'Settings', icon: Settings }
]

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  activeProject,
  recordCount
}) => {
  return (
    <aside className="w-64 shrink-0 bg-slate-900 text-slate-100 flex flex-col border-r border-slate-800 select-none">
      <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400">
          <Award className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-sm tracking-tight text-white truncate">
            CertiFlow
          </div>
          <div className="text-[10px] text-sky-400 font-medium tracking-wide truncate">
            Certificate Automation, Simplified.
          </div>
        </div>
      </div>

      {activeProject && (
        <div className="mx-3 mt-4 p-3 rounded-lg bg-slate-800/80 border border-slate-700/70">
          <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            Active Project
          </div>
          <div className="text-sm font-medium text-white truncate mt-0.5">
            {activeProject.name}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 flex items-center justify-between">
            <span>{activeProject.templates.length} template(s)</span>
            <span>{recordCount} record(s)</span>
          </div>
        </div>
      )}

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const disabled = item.requiresProject && !activeProject
          const isActive = activePage === item.id
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-sky-600 text-white shadow-sm'
                  : disabled
                    ? 'text-slate-600 cursor-not-allowed'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="px-4 py-3 border-t border-slate-800 text-[10px] leading-relaxed text-slate-500">
        <div className="font-semibold text-slate-300">CertiFlow</div>
        <div>Certificate Automation, Simplified.</div>
        <div className="mt-1 text-slate-400">Designed &amp; Developed by Saugat</div>
        <div className="text-slate-600">© 2026 CertiFlow. All rights reserved.</div>
      </div>
    </aside>
  )
}
