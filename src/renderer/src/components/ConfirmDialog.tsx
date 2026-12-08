import { PrimaryButton } from './PrimaryButton'

interface ConfirmDialogProps {
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-sm rounded-xl2 bg-white dark:bg-card-dark p-6 shadow-softHover animate-scaleIn">
        <h3 className="text-base font-semibold text-primary dark:text-white">{title}</h3>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <PrimaryButton variant="ghost" onClick={onCancel} className="!px-4 !py-2 text-xs">
            Cancel
          </PrimaryButton>
          <PrimaryButton variant="primary" onClick={onConfirm} className="!px-4 !py-2 text-xs">
            {confirmLabel}
          </PrimaryButton>
        </div>
      </div>
    </div>
  )
}
