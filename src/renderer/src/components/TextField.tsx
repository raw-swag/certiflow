import { forwardRef, InputHTMLAttributes } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  ({ label, error, hint, className = '', ...rest }, ref) => {
    return (
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-primary dark:text-slate-200">
          {label}
        </span>
        <input
          ref={ref}
          className={`w-full rounded-xl2 border bg-white dark:bg-card-dark px-4 py-3 text-sm text-primary dark:text-slate-100
            placeholder:text-slate-400 outline-none transition-all duration-150
            focus:ring-2 focus:ring-accent/30 focus:border-accent
            ${error ? 'border-red-400' : 'border-slate-200 dark:border-slate-700'}
            ${className}`}
          {...rest}
        />
        {error ? (
          <span className="mt-1.5 block text-xs font-medium text-red-500">{error}</span>
        ) : hint ? (
          <span className="mt-1.5 block text-xs text-slate-400">{hint}</span>
        ) : null}
      </label>
    )
  }
)

TextField.displayName = 'TextField'
