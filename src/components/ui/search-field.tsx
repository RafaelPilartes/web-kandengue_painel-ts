import { forwardRef, useId, type InputHTMLAttributes } from 'react'
import { Search } from 'lucide-react'
import { fieldControl } from '@/components/ui/field'
import { cn } from '@/lib/tailwind-merge'

/**
 * A labelled search box. The search runs as you type, so there is no button:
 * `value` and `onChange` pass straight through to the input.
 */
export const SearchField = forwardRef<
  HTMLInputElement,
  { label: string } & InputHTMLAttributes<HTMLInputElement>
>(({ label, className, id, ...props }, ref) => {
  const auto = useId()
  const fieldId = id ?? auto
  return (
    <div className={cn('relative w-full', className)}>
      <label htmlFor={fieldId} className="sr-only">
        {label}
      </label>
      <Search
        size={18}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
      />
      <input
        ref={ref}
        id={fieldId}
        type="search"
        className={cn(fieldControl, 'pl-10')}
        {...props}
      />
    </div>
  )
})
SearchField.displayName = 'SearchField'
