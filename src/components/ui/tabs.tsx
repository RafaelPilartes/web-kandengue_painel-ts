// src/components/ui/tabs.tsx
import { cn } from '@/lib/tailwind-merge'
import * as React from 'react'

interface TabsProps {
  defaultValue: string
  /** Called on every tab change, so a page can load a tab's data lazily. */
  onValueChange?: (value: string) => void
  children: React.ReactNode
}

interface TabsContextType {
  value: string
  setValue: (val: string) => void
}

const TabsContext = React.createContext<TabsContextType | null>(null)

export function Tabs({ defaultValue, onValueChange, children }: TabsProps) {
  const [value, setValueState] = React.useState(defaultValue)
  const setValue = React.useCallback(
    (next: string) => {
      setValueState(next)
      onValueChange?.(next)
    },
    [onValueChange]
  )

  return (
    <TabsContext.Provider value={{ value, setValue }}>
      <div className="w-full">{children}</div>
    </TabsContext.Provider>
  )
}

export function TabsList({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex border-b border-gray-200 dark:border-gray-700 gap-2 flex-row ">
      {children}
    </div>
  )
}

export function TabsTrigger({
  value,
  children
}: {
  value: string
  children: React.ReactNode
}) {
  const ctx = React.useContext(TabsContext)
  if (!ctx) throw new Error('TabsTrigger must be used inside Tabs')

  const isActive = ctx.value === value

  return (
    <button
      onClick={() => ctx.setValue(value)}
      className={cn(
        'px-4 py-2 -mb-px font-medium text-sm border-b-2 transition-colors',
        isActive
          ? 'border-primary-300 text-primary-300 dark:border-primary-200 dark:text-primary-200'
          : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
      )}
    >
      {children}
    </button>
  )
}

export function TabsContent({
  value,
  children
}: {
  value: string
  children: React.ReactNode
}) {
  const ctx = React.useContext(TabsContext)
  if (!ctx) throw new Error('TabsContent must be used inside Tabs')

  if (ctx.value !== value) return null

  return <div className="mt-4">{children}</div>
}

export interface DetailTab {
  value: string
  label: string
  /** A total the page already reads from a server count; never a list length. */
  count?: number
  icon?: React.ReactNode
  /** A dot on the tab: something inside it needs attention (e.g. a form error). */
  alert?: boolean
  content: React.ReactNode
}

/**
 * The tabs of a detail page, with the ARIA tab pattern: left/right arrows move
 * between tabs, Home/End jump to the ends. Only the active panel renders its
 * content, so a tab's data loads lazily. The tab is not stored in the URL.
 */
export function DetailTabs({
  defaultValue,
  value: controlled,
  onValueChange,
  keepMounted = false,
  tabs
}: {
  defaultValue: string
  /** Makes the selection controlled (a form switches to the tab with an error). */
  value?: string
  onValueChange?: (value: string) => void
  /**
   * Renders every panel and only hides the inactive ones, so the fields of a
   * form keep their values and still take part in its validation.
   */
  keepMounted?: boolean
  tabs: DetailTab[]
}) {
  const [inner, setValue] = React.useState(defaultValue)
  const value = controlled ?? inner
  const baseId = React.useId()
  // A `defaultValue` that is not in `tabs` falls back to the first tab, so
  // one tab is always in the tab order.
  const current = tabs.some(t => t.value === value) ? value : tabs[0]?.value
  const refs = React.useRef<Record<string, HTMLButtonElement | null>>({})

  const select = (next: string, focus = false) => {
    setValue(next)
    onValueChange?.(next)
    if (focus) refs.current[next]?.focus()
  }

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const last = tabs.length - 1
    const target =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null
    if (target === null) return
    event.preventDefault()
    select(tabs[target].value, true)
  }

  return (
    <div className="w-full">
      <div
        role="tablist"
        className="flex gap-2 overflow-x-auto border-b border-gray-200 dark:border-gray-700"
      >
        {tabs.map((tab, index) => {
          const active = tab.value === current
          return (
            <button
              key={tab.value}
              ref={el => {
                refs.current[tab.value] = el
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.value}`}
              aria-selected={active}
              aria-controls={`${baseId}-panel-${tab.value}`}
              tabIndex={active ? 0 : -1}
              onClick={() => select(tab.value)}
              onKeyDown={event => onKeyDown(event, index)}
              className={cn(
                '-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
                active
                  ? 'border-primary-300 text-primary-300 dark:border-primary-200 dark:text-primary-200'
                  : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
              )}
            >
              {tab.icon}
              {tab.label}
              {tab.alert && (
                <span
                  role="img"
                  aria-label="com erros"
                  className="h-2 w-2 rounded-full bg-red-500"
                />
              )}
              {tab.count !== undefined && (
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-gray-700 dark:bg-gray-700 dark:text-gray-200">
                  {tab.count}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {tabs.map(tab => (
        <div
          key={tab.value}
          role="tabpanel"
          data-tab={tab.value}
          id={`${baseId}-panel-${tab.value}`}
          aria-labelledby={`${baseId}-tab-${tab.value}`}
          hidden={tab.value !== current}
          tabIndex={0}
          className="mt-4"
        >
          {keepMounted || tab.value === current ? tab.content : null}
        </div>
      ))}
    </div>
  )
}
