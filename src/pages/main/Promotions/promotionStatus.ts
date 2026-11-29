import type { PromotionEntity } from '@/core/entities/Promotion'
import { formatKwanza } from '@/utils/number'

/** The key of the `promotion` status domain: derived from the validity window and the flag. */
export function promotionStatusKey(
  p: Pick<PromotionEntity, 'valid_from' | 'valid_until' | 'active'>
): 'expired' | 'scheduled' | 'inactive' | 'active' {
  const now = Date.now()
  if (now > p.valid_until.getTime()) return 'expired'
  if (now < p.valid_from.getTime()) return 'scheduled'
  if (!p.active) return 'inactive'
  return 'active'
}

/** What the list and the detail show as the discount: "15 %", "2 000 Kz" or the free ride. */
export function formatPromotionValue(
  p: Pick<PromotionEntity, 'type' | 'value'>
): string {
  if (p.type === 'percentage') return `${p.value} %`
  if (p.type === 'free_ride') return '100 %'
  return formatKwanza(p.value)
}
