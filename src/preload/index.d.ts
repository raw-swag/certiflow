import type { UniversalCertificateAPI } from '@shared/types'

declare global {
  interface Window {
    certStudio: UniversalCertificateAPI
  }
}

export {}
