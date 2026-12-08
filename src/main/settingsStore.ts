import Store from 'electron-store'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'
import type { AppSettings, FontDefinition } from '@shared/types'
import { getBundledResourcePath } from './resourcePaths'

let store: Store<AppSettings> | null = null

export function getGlobalFonts(): FontDefinition[] {
  const fonts: FontDefinition[] = [
    {
      key: 'inter',
      label: 'Inter (Sans-Serif)',
      regularPath: getBundledResourcePath('fonts/Inter-Regular.ttf'),
      boldPath: getBundledResourcePath('fonts/Inter-Bold.ttf')
    },
    {
      key: 'playfair',
      label: 'Playfair Display (Serif)',
      regularPath: getBundledResourcePath('fonts/PlayfairDisplay-Regular.ttf'),
      boldPath: getBundledResourcePath('fonts/PlayfairDisplay-Bold.ttf')
    }
  ]
  return fonts.filter((f) => existsSync(f.regularPath))
}

export function getDefaultOutputFolder(): string {
  const docs = app.getPath('documents')
  const folder = join(docs, 'UniversalCertificateStudio', 'Output')
  if (!existsSync(folder)) {
    mkdirSync(folder, { recursive: true })
  }
  return folder
}

export function initSettingsStore(): Store<AppSettings> {
  if (store) return store
  store = new Store<AppSettings>({
    name: 'universal-certificate-studio-settings',
    defaults: {
      theme: 'light',
      defaultOutputFolder: getDefaultOutputFolder(),
      recentProjectIds: [],
      globalFonts: getGlobalFonts()
    }
  })
  return store
}

export function getAppSettings(): AppSettings {
  const s = initSettingsStore()
  const current = s.store
  return {
    ...current,
    globalFonts: getGlobalFonts()
  }
}

export function saveAppSettings(partial: Partial<AppSettings>): AppSettings {
  const s = initSettingsStore()
  const next: AppSettings = {
    ...s.store,
    ...partial,
    globalFonts: getGlobalFonts()
  }
  s.store = next
  return next
}

export function pushRecentProject(projectId: string): void {
  const s = initSettingsStore()
  const current = s.store.recentProjectIds || []
  const updated = [projectId, ...current.filter((id) => id !== projectId)].slice(0, 10)
  s.set('recentProjectIds', updated)
}
