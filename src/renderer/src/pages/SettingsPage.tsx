import React, { useState } from 'react'
import { FolderOpen, Sun, Moon, Monitor, Sliders, Info } from 'lucide-react'
import type { AppSettings } from '@shared/types'
import { AboutCertiFlow } from '../components/AboutCertiFlow'

interface SettingsPageProps {
  settings: AppSettings
  appVersion: string
  onSaveSettings: (partial: Partial<AppSettings>) => Promise<void>
}

type SettingsTab = 'general' | 'about'

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  appVersion,
  onSaveSettings
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general')
  const handlePickDefaultFolder = async () => {
    const folder = await window.certStudio.pickOutputFolder()
    if (folder) {
      await onSaveSettings({ defaultOutputFolder: folder })
    }
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Application Settings</h1>
          <p className="text-sm text-slate-500">
            Global preferences and product information for CertiFlow.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'general'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            General
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('about')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === 'about'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            About CertiFlow
          </button>
        </div>
      </div>

      {activeTab === 'about' ? (
        <AboutCertiFlow appVersion={appVersion} />
      ) : (
        <>
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div>
          <label className="block text-sm font-medium mb-2">Appearance</label>
          <div className="flex gap-2">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor }
              ] as const
            ).map((opt) => {
              const Icon = opt.icon
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSaveSettings({ theme: opt.id })}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium ${
                    settings.theme === opt.id
                      ? 'bg-sky-600 text-white border-sky-600'
                      : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            Default Output Folder for New Projects
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={settings.defaultOutputFolder}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handlePickDefaultFolder}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium"
            >
              <FolderOpen className="w-4 h-4" /> Browse
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Bundled Global Fonts</label>
          <div className="space-y-1.5">
            {settings.globalFonts.map((f) => (
              <div
                key={f.key}
                className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-sm flex items-center justify-between"
              >
                <span className="font-medium">{f.label}</span>
                <span className="text-xs font-mono text-slate-400">{f.key}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">About</h2>
        <div className="pt-1">
          <div className="text-lg font-bold text-slate-900 dark:text-white">CertiFlow</div>
          <div className="text-sm text-sky-600 dark:text-sky-400 font-medium">
            Certificate Automation, Simplified.
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
            An Independent Product
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            Designed &amp; Developed by Saugat
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 mt-2">
            © 2026 CertiFlow. All rights reserved.
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  )
}
