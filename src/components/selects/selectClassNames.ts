import { fieldControl } from '@/components/ui/field'
import { cn } from '@/lib/tailwind-merge'
import type { ClassNamesConfig, GroupBase } from 'react-select'

/*
 * Styled with the panel's classes, not react-select's inline styles: those
 * followed prefers-color-scheme, and this panel's theme is a class on the
 * page, so the menu stayed dark in the light theme.
 */
export function selectClassNames<
  Option,
  IsMulti extends boolean = false
>(): ClassNamesConfig<Option, IsMulti, GroupBase<Option>> {
  return {
    control: state =>
      cn(
        fieldControl,
        'flex min-h-10 !py-0.5 cursor-pointer',
        state.isDisabled &&
          'cursor-not-allowed bg-gray-100 opacity-60 dark:bg-gray-800',
        state.isFocused &&
          'border-primary-200 ring-2 ring-primary-200/30 dark:border-primary-200'
      ),
    placeholder: () => 'text-gray-500 dark:text-gray-400',
    singleValue: () => 'text-dark dark:text-light',
    multiValue: () =>
      'rounded-md bg-gray-100 dark:bg-gray-700 px-1.5 text-xs',
    multiValueLabel: () => 'text-dark dark:text-light',
    multiValueRemove: () =>
      'ml-1 rounded text-gray-500 hover:text-dark dark:text-gray-400 dark:hover:text-light',
    input: () => 'text-dark dark:text-light',
    indicatorsContainer: () => 'gap-1 text-gray-500 dark:text-gray-400',
    clearIndicator: () => 'rounded p-0.5 hover:text-dark dark:hover:text-light',
    dropdownIndicator: () => 'p-0.5',
    indicatorSeparator: () => 'my-1 w-px bg-gray-300 dark:bg-gray-600',
    menu: () =>
      'mt-1 overflow-hidden rounded-lg border border-gray-200 bg-light py-1 shadow-lg shadow-gray-900/10 dark:border-gray-600 dark:bg-dark dark:shadow-black/40',
    groupHeading: () =>
      'px-3 pb-1 pt-2 text-xs font-semibold uppercase text-gray-500 dark:text-gray-400',
    option: state =>
      cn(
        'cursor-pointer px-3 py-2 text-sm text-dark dark:text-light',
        state.isFocused && 'bg-gray-100 dark:bg-gray-700',
        state.isSelected && 'font-medium text-primary-200 dark:text-primary-100'
      ),
    noOptionsMessage: () => 'px-3 py-2 text-sm text-gray-500 dark:text-gray-400',
    loadingMessage: () => 'px-3 py-2 text-sm text-gray-500 dark:text-gray-400'
  }
}
