import { PrimaryButton } from './PrimaryButton'

interface SuccessCardProps {
  fileName: string
  filePath: string
  onOpenFolder: () => void
  onOpenFile: () => void
  onDismiss: () => void
}

export function SuccessCard({
  fileName,
  filePath,
  onOpenFolder,
  onOpenFile,
  onDismiss
}: SuccessCardProps) {
  return (
    <div className="animate-scaleIn rounded-xl2 border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-6 shadow-soft">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
          ✓
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-emerald-800 dark:text-emerald-300">
            Certificate Generated Successfully
          </p>
          <p className="mt-1 truncate text-sm text-emerald-700 dark:text-emerald-400" title={filePath}>
            {filePath}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <PrimaryButton onClick={onOpenFolder} variant="primary" className="!px-4 !py-2 text-xs">
              Open Folder
            </PrimaryButton>
            <PrimaryButton onClick={onOpenFile} variant="secondary" className="!px-4 !py-2 text-xs">
              Open {fileName}
            </PrimaryButton>
            <PrimaryButton onClick={onDismiss} variant="ghost" className="!px-4 !py-2 text-xs">
              Dismiss
            </PrimaryButton>
          </div>
        </div>
      </div>
    </div>
  )
}
