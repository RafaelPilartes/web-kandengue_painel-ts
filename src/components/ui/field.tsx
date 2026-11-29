import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes
} from 'react'
import { cn } from '@/lib/tailwind-merge'

/** The panel's control look: also used by the older inputs and selects. */
export const fieldControl =
  'w-full rounded-lg border border-gray-300 bg-light px-3 py-2 text-sm text-dark placeholder:text-gray-500 dark:placeholder:text-gray-400 transition-colors ' +
  'focus:border-primary-200 focus:outline-none focus:ring-2 focus:ring-primary-200/30 ' +
  'disabled:cursor-not-allowed disabled:bg-gray-100 disabled:opacity-60 dark:disabled:bg-gray-800 dark:border-gray-600 dark:bg-baseBgDark dark:text-light ' +
  'aria-[invalid=true]:border-red-500'

export const fieldLabel = 'text-sm font-medium text-gray-700 dark:text-gray-200'

/** Label, control and message, wired for screen readers. */
function FieldShell({
  id,
  label,
  hint,
  error,
  required,
  children
}: {
  id: string
  label: string
  hint?: string
  error?: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={fieldLabel}>
        {label}
        {required && (
          <>
            <span aria-hidden="true" className="ml-0.5 text-primary-300">
              *
            </span>
            <span className="sr-only"> (obrigatório)</span>
          </>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : hint ? (
        <p
          id={`${id}-msg`}
          className="text-xs text-gray-500 dark:text-gray-400"
        >
          {hint}
        </p>
      ) : null}
    </div>
  )
}

type Common = {
  label: string
  /** Help shown under the control. */
  hint?: string
  error?: string
  /** Native `required`: the browser blocks submit and announces it. */
  required?: boolean
}

/**
 * The panel's text/number input. `unit` is a suffix drawn inside the control
 * ("Kz", "Kz/km", "%", "min") and read out as part of the field's description.
 * It forwards the ref, so it works with react-hook-form's `register`.
 */
export const FormField = forwardRef<
  HTMLInputElement,
  Common & { unit?: string } & InputHTMLAttributes<HTMLInputElement>
>(({ label, hint, error, required, unit, className, id, style, ...props }, ref) => {
  const auto = useId()
  const fieldId = id ?? auto
  const describedBy =
    [unit && `${fieldId}-unit`, (error || hint) && `${fieldId}-msg`]
      .filter(Boolean)
      .join(' ') || undefined
  return (
    <FieldShell
      id={fieldId}
      label={label}
      hint={hint}
      error={error}
      required={required}
    >
      <div className="relative">
        <input
          ref={ref}
          id={fieldId}
          aria-invalid={!!error}
          required={required}
          aria-describedby={describedBy}
          className={cn(fieldControl, className)}
          style={
            unit
              ? { paddingRight: `calc(${unit.length}ch + 1.75rem)`, ...style }
              : style
          }
          {...props}
        />
        {unit && (
          <span
            id={`${fieldId}-unit`}
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-gray-500 dark:text-gray-400"
          >
            {unit}
          </span>
        )}
      </div>
    </FieldShell>
  )
})
FormField.displayName = 'FormField'

/** The plain text input: a `FormField` without a unit. */
export const TextField = FormField

export const TextAreaField = forwardRef<
  HTMLTextAreaElement,
  Common & TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ label, hint, error, required, className, id, ...props }, ref) => {
  const auto = useId()
  const fieldId = id ?? auto
  return (
    <FieldShell
      id={fieldId}
      label={label}
      hint={hint}
      error={error}
      required={required}
    >
      <textarea required={required}
        ref={ref}
        id={fieldId}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${fieldId}-msg` : undefined}
        className={cn(fieldControl, 'min-h-24', className)}
        {...props}
      />
    </FieldShell>
  )
})
TextAreaField.displayName = 'TextAreaField'

export const SelectField = forwardRef<
  HTMLSelectElement,
  Common &
    SelectHTMLAttributes<HTMLSelectElement> & {
      options: { value: string; label: string }[]
      placeholder?: string
    }
>(
  (
    { label, hint, error, required, className, id, options, placeholder, ...props },
    ref
  ) => {
    const auto = useId()
    const fieldId = id ?? auto
    return (
      <FieldShell
        id={fieldId}
        label={label}
        hint={hint}
        error={error}
        required={required}
      >
        <select required={required}
          ref={ref}
          id={fieldId}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${fieldId}-msg` : undefined}
          className={cn(fieldControl, className)}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map(o => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </FieldShell>
    )
  }
)
SelectField.displayName = 'SelectField'
