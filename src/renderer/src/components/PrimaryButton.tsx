import { ButtonHTMLAttributes, ReactNode } from 'react'

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  loading?: boolean
  variant?: 'primary' | 'secondary' | 'ghost'
}

const variantClasses: Record<NonNullable<PrimaryButtonProps['variant']>, string> = {
  primary:
    'bg-accent hover:bg-accent-hover text-white shadow-soft hover:shadow-softHover disabled:bg-accent/50',
  secondary:
    'bg-white dark:bg-card-dark border border-slate-200 dark:border-slate-700 text-primary dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800',
  ghost: 'bg-transparent text-primary dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
}

export function PrimaryButton({
  children,
  loading,
  variant = 'primary',
  className = '',
  disabled,
  ...rest
}: PrimaryButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl2 px-5 py-3 text-sm font-semibold
        transition-all duration-150 ease-out active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100
        ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      )}
      {children}
    </button>
  )
}
