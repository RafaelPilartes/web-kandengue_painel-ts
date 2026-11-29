import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import type { PromotionEntity } from '@/core/entities/Promotion'
import { usePromotionsActions } from '@/viewModels/PromotionViewModel'

/**
 * Activates or deactivates a promotion after asking. One decision for the
 * list and the detail page, so both say the same thing.
 */
export function useTogglePromotion() {
  const confirm = useConfirm()
  const { toggleActive } = usePromotionsActions()

  async function togglePromotion(p: Pick<PromotionEntity, 'code' | 'active'>) {
    // A second confirmation while the first call runs would double the toast.
    if (toggleActive.isPending) return
    const deactivating = p.active
    const confirmed = await confirm(
      deactivating
        ? {
            title: `Desactivar a promoção ${p.code}?`,
            description:
              'O código deixa de poder ser usado pelos passageiros até ser activado de novo.',
            confirmLabel: 'Desactivar promoção',
            tone: 'danger'
          }
        : {
            title: `Activar a promoção ${p.code}?`,
            description:
              'O código volta a poder ser usado pelos passageiros, dentro do período de validade e dos limites definidos.',
            confirmLabel: 'Activar promoção'
          }
    )
    if (!confirmed) return

    try {
      await toggleActive.mutateAsync({ code: p.code, active: !p.active })
      showToast(
        'success',
        deactivating
          ? `Promoção ${p.code} desactivada.`
          : `Promoção ${p.code} activada.`
      )
    } catch (err) {
      const reason = err instanceof Error && err.message ? `: ${err.message}` : ''
      showToast(
        'error',
        `Não foi possível ${deactivating ? 'desactivar' : 'activar'} a promoção ${p.code}${reason}. Tente outra vez.`
      )
    }
  }

  return Object.assign(togglePromotion, {
    isPending: toggleActive.isPending
  })
}
