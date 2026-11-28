import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { useReferralSettingsViewModel } from '@/viewModels/ReferralSettingsViewModel'
import { showToast } from '@/utils/toasts'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/field'
import { SettingsGroup } from '@/components/ui/settings-group'
import { LastChange } from './LastChange'

export function ReferralSettings() {
  const { settings, minimum, isLoading, updateMinimum, isSubmitting } =
    useReferralSettingsViewModel()

  const [value, setValue] = useState<string>('')

  useEffect(() => {
    setValue(minimum.toString())
  }, [minimum])

  const handleSave = async () => {
    const parsed = Number(value)
    if (value.trim() === '' || Number.isNaN(parsed) || parsed < 0) {
      showToast('error', 'Indique um valor igual ou superior a 0 Kz.')
      return
    }
    try {
      await updateMinimum(parsed)
      showToast('success', 'Valor mínimo de saque guardado.')
    } catch (err: any) {
      showToast('error', err.message ?? 'Não foi possível guardar o valor.')
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsGroup
        title="Saque dos ganhos por indicação"
        description="Quem convida amigos acumula ganhos pendentes. Só pode pedir o saque quando o total chega a este valor."
      >
        <div className="max-w-sm">
          <FormField
            label="Valor mínimo para pedir saque"
            unit="Kz"
            type="number"
            min={0}
            value={value}
            onChange={e => setValue(e.target.value)}
            disabled={isLoading}
            hint="Abaixo deste valor o pedido de saque é recusado."
          />
        </div>
        <LastChange at={settings?.updated_at} />
        <div className="flex justify-end">
          <Button
            icon={<Save size={16} aria-hidden="true" />}
            onClick={handleSave}
            loading={isSubmitting}
            disabled={isLoading}
          >
            Guardar alterações
          </Button>
        </div>
      </SettingsGroup>
    </div>
  )
}
