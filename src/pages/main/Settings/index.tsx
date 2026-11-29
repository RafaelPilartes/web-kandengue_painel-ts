import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Info } from 'lucide-react'
import { Sidebar } from './components/Sidebar'
import { GeneralSettings } from './components/GeneralSettings'
import { ReferralSettings } from './components/ReferralSettings'
import { AppVersionsSettings } from './components/AppVersionsSettings'
import { WalletTopupSettings } from './components/WalletTopupSettings'
import { RegionsSettings } from './components/RegionsSettings'
import type { SettingsOption } from './settingsOptions'
import { routsNameMain } from '@/constants/routsName'
import { PageHeader } from '@/components/ui/page-header'

/**
 * ⚠️ **As abas Tarifas e Pagamentos saíram deste ecrã.**
 *
 * Editavam `rideRates`, que é legado: quem fixa preços desde o motor de
 * preços é `pricingProfiles`, em Preços → Perfis, escrito pela API com
 * `version` incrementada e um registo em `pricingAuditLogs`. Nenhuma das duas
 * apps lê `rideRates`, e a regra passou-o a `allow write: if false` — as abas
 * davam um ecrã que falha ao gravar.
 *
 * Com elas foi-se o "Salvar Alterações" do cabeçalho, que só servia para
 * gravar `rideRates`: as quatro secções que ficam têm cada uma o seu botão.
 */
export function SettingsPage() {
  const [selectedOption, setSelectedOption] =
    useState<SettingsOption>('referral')

  const renderContent = () => {
    switch (selectedOption) {
      case 'general':
        return <GeneralSettings />
      case 'referral':
        return <ReferralSettings />
      case 'appVersions':
        return <AppVersionsSettings />
      case 'walletTopup':
        return <WalletTopupSettings />
      case 'regions':
        return <RegionsSettings />
      default:
        return null
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Configurações"
        description="Parâmetros que as apps e o servidor leem em tempo real."
        breadcrumbs={[{ label: 'Configurações' }]}
      />

      <div className="grid gap-6 md:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Sidebar
            selectedOption={selectedOption}
            setSelectedOption={setSelectedOption}
          />
          {/* Whoever comes here looking for prices finds where they went. */}
          <p className="flex items-start gap-2 rounded-md bg-light p-4 text-xs text-gray-600 dark:bg-dark dark:text-gray-300">
            <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <span>
              As tarifas, a repartição e os acréscimos estão em{' '}
              <Link
                to={routsNameMain.pricing.profiles}
                className="font-semibold text-primary-300 hover:underline dark:text-primary-100"
              >
                Preços → Perfis
              </Link>
            </span>
          </p>
        </div>

        <main className="min-w-0">{renderContent()}</main>
      </div>
    </div>
  )
}
