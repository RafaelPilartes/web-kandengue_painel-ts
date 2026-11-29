import { AD_NEW_USER_DAYS_DEFAULT } from '@rafaelpilartes/kandengue-shared/constants'
import type { AdAudience } from '@rafaelpilartes/kandengue-shared/interfaces'

/**
 * The audience in plain words: "Luanda, Benguela · clientes novos (até 30
 * dias) · sem corridas". `regionNames` maps a region code to its name; a code
 * with no name (a region removed since) is shown as the code.
 */
export function describeAudience(
  audience: AdAudience | undefined,
  regionNames: ReadonlyMap<string, string> = new Map()
): string {
  const a = audience ?? {}
  const parts: string[] = []

  const codes = a.region_codes ?? []
  parts.push(
    codes.length > 0
      ? codes.map(code => regionNames.get(code) ?? code).join(', ')
      : 'Todas as regiões'
  )

  const days = a.new_user_days ?? AD_NEW_USER_DAYS_DEFAULT
  if (a.user_age === 'new') parts.push(`clientes novos (até ${days} dias)`)
  else if (a.user_age === 'existing')
    parts.push(`clientes antigos (há mais de ${days} dias)`)
  else parts.push('todos os clientes')

  if (a.rides === 'with') parts.push('com corridas')
  else if (a.rides === 'without') parts.push('sem corridas')
  else parts.push('com ou sem corridas')

  return parts.join(' · ')
}
