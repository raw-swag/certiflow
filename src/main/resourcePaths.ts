import { app } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

/**
 * Resolves a path inside the bundled /resources folder (template PNG,
 * default fonts). In development this is the project's own /resources
 * directory; in a packaged build, electron-builder copies /resources into
 * process.resourcesPath (see electron-builder.yml -> extraResources).
 */
export function getBundledResourcePath(...segments: string[]): string {
  const base = is.dev ? join(app.getAppPath(), 'resources') : process.resourcesPath
  return join(base, ...segments)
}
