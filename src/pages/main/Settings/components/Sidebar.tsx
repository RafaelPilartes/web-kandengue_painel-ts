import { Banknote, Globe2, Landmark, Smartphone } from 'lucide-react'
import { cn } from '@/lib/tailwind-merge'
import type { SettingsOption } from '../settingsOptions'

interface SidebarProps {
  selectedOption: SettingsOption
  setSelectedOption: (option: SettingsOption) => void
}

/*
 * The "general" section is hidden on purpose: its three controls (appearance,
 * language, alert sounds) only change local state and save nothing. The type,
 * the `case` in `index.tsx` and `GeneralSettings.tsx` stay so the section can
 * come back as soon as it saves something. Prices live in Preços → Perfis.
 */
const items = [
  {
    key: 'referral',
    label: 'Indicações',
    icon: Banknote,
    description: 'Saque dos ganhos por indicação'
  },
  {
    key: 'appVersions',
    label: 'Versões das apps',
    icon: Smartphone,
    description: 'Mínima e mais recente'
  },
  {
    key: 'walletTopup',
    label: 'Dados bancários',
    icon: Landmark,
    description: 'Conta dos carregamentos'
  },
  {
    key: 'regions',
    label: 'Regiões',
    icon: Globe2,
    description: 'Verificação de província'
  }
] as const

export function Sidebar({ selectedOption, setSelectedOption }: SidebarProps) {
  return (
    <nav
      aria-label="Secções das configurações"
      className="flex gap-2 overflow-x-auto rounded-md bg-light p-3 dark:bg-dark md:flex-col md:overflow-visible"
    >
      {items.map(item => {
        const isActive = selectedOption === item.key
        const Icon = item.icon
        return (
          <button
            key={item.key}
            type="button"
            aria-current={isActive ? 'page' : undefined}
            onClick={() => setSelectedOption(item.key)}
            className={cn(
              'flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200',
              isActive
                ? 'bg-primary-50 text-primary-300 dark:bg-primary-900/40 dark:text-primary-100'
                : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700/50'
            )}
          >
            <Icon size={18} aria-hidden="true" className="shrink-0" />
            <span className="flex flex-col">
              <span className="text-sm font-semibold">{item.label}</span>
              <span className="text-xs font-normal text-gray-500 dark:text-gray-400">
                {item.description}
              </span>
            </span>
          </button>
        )
      })}
    </nav>
  )
}
