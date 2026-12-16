import React from 'react'
import { Award, ExternalLink, Globe, Code2, MessageSquarePlus, User } from 'lucide-react'
import toast from 'react-hot-toast'

interface AboutCertiFlowProps {
  appVersion: string
}

const EXTERNAL_LINKS = [
  {
    label: 'Developer Portfolio',
    description: 'saugatrauniyar.com.np',
    url: 'https://www.saugatrauniyar.com.np/',
    icon: User
  },
  {
    label: 'Official Product Website',
    description: 'raw-swag.github.io/certiflow',
    url: 'https://raw-swag.github.io/certiflow/',
    icon: Globe
  },
  {
    label: 'GitHub Repository',
    description: 'github.com/raw-swag/certiflow',
    url: 'https://github.com/raw-swag/certiflow',
    icon: Code2
  }
] as const

const FEEDBACK_URL = 'https://github.com/raw-swag/certiflow/issues/new'

export const AboutCertiFlow: React.FC<AboutCertiFlowProps> = ({ appVersion }) => {
  const handleOpenExternal = async (url: string) => {
    const result = await window.certStudio.openExternalUrl(url)
    if (!result.success) {
      toast.error(result.error || 'Unable to open link in your browser.')
    }
  }

  return (
    <div className="space-y-5">
      {/* Product Identity */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-slate-900 dark:bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
            <Award className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">CertiFlow</h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                v{appVersion}
              </span>
            </div>
            <p className="text-sm font-medium text-sky-600 dark:text-sky-400 mt-0.5">
              Certificate Automation, Simplified.
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
              A local-first desktop application for designing personalized certificates, generating
              PDFs in bulk from spreadsheets, and delivering them individually via Gmail SMTP.
            </p>
          </div>
        </div>
      </div>

      {/* Developer Recognition */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Designed &amp; Developed by
          </p>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
            Saugat Rauniyar
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Independent Software Developer
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {EXTERNAL_LINKS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.url}
                type="button"
                onClick={() => handleOpenExternal(item.url)}
                className="flex items-start justify-between gap-2 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-600 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left transition-colors group"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400">
                    <Icon className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
                    <span className="truncate">{item.label}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-1">
                    {item.description}
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-sky-500 mt-0.5" />
              </button>
            )
          })}
        </div>
      </div>

      {/* Feedback & Support */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Feedback &amp; Support
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Found a bug or have an idea? Your feedback helps improve CertiFlow.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleOpenExternal(FEEDBACK_URL)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors shrink-0"
        >
          <MessageSquarePlus className="w-4 h-4" />
          Share Feedback
        </button>
      </div>

      {/* Application Information */}
      <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span>Version {appVersion} • Independent Product</span>
        <span>Copyright © 2026 CertiFlow. All rights reserved.</span>
      </div>
    </div>
  )
}
