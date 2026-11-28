import { Avatar } from '@/components/ui/avatar'
import { useEffect, useRef, useState, type JSX } from 'react'

interface DropdownUserItem {
  icon?: JSX.Element
  label: string
  /** Secondary line under the label (e.g. the admin's role). */
  description?: string
  /** Without a handler the item is a plain, non-clickable label. */
  onCLick?: () => void
}
interface UserInfo {
  photo: string
  name: string
  function: string
}

interface DropdownUserProps {
  user: UserInfo
  options: DropdownUserItem[]
}

export function DropdownUser({ user, options }: DropdownUserProps) {
  const dropdownRef = useRef<HTMLDivElement | null>(null)
  const [isOpen, setIsOpen] = useState(false)

  const toggleDropdownUser = () => {
    setIsOpen(!isOpen)
  }

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <div>
        <button
          id="dropdownInformationButton"
          type="button"
          aria-label="Menu do utilizador"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={toggleDropdownUser}
          className="flex flex-row items-start justify-center gap-0 space-x-4"
        >
          <Avatar src={user.photo} alt={user.name} size="base" />
        </button>
      </div>

      {isOpen && (
        <div className="origin-top-right absolute right-0 z-30 mt-2 w-56 rounded-md border border-gray-200 shadow-lg dark:border-gray-600">
          <div className="py-1 bg-light dark:bg-[#374151] rounded-md shadow-xs">
            {options.map(option => {
              const content = (
                <>
                  {option.icon}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">{option.label}</span>
                    {option.description && (
                      <span className="truncate text-[0.7rem] text-gray-500 dark:text-gray-400">
                        {option.description}
                      </span>
                    )}
                  </span>
                </>
              )
              return option.onCLick ? (
                <button
                  key={option.label}
                  type="button"
                  role="menuitem"
                  onClick={option.onCLick}
                  className="w-full text-left px-4 py-2 text-xs font-normal flex flex-row items-center justify-start gap-3 hover:bg-gray-100 hover:text-gray-900 transition-all duration-300"
                >
                  {content}
                </button>
              ) : (
                <div
                  key={option.label}
                  className="w-full border-b border-gray-200 px-4 py-2 text-xs font-medium flex flex-row items-center justify-start gap-3 dark:border-gray-600"
                >
                  {content}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
