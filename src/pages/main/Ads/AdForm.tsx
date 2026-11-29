import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronDown, Eye, Save, Send } from 'lucide-react'
import { routsNameMain } from '@/constants/routsName'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { Button } from '@/components/ui/button'
import { AdPhonePreview } from '@/components/ads/AdPhonePreview'
import { previewFromForm } from '@/components/ads/adPreviewData'
import { ApiError, mapApiError } from '@/helpers/apiError'
import { showToast } from '@/utils/toasts'
import {
  useAdActions,
  useAdDetail,
  usePromoCodeCheck
} from '@/viewModels/AdViewModel'
import {
  AudienceSection,
  ContentSection,
  ScheduleSection,
  TypeSection,
  TypeSpecificSection,
  type SetField
} from './AdFormSections'
import {
  adToFormState,
  buildAdPayload,
  emptyAdForm,
  summariseErrors,
  usesPromoCode,
  validateAdForm,
  type AdFormState
} from './adFormModel'
import { saveEditedAd } from './adSave'
import type { AdStatus } from '@rafaelpilartes/kandengue-shared/types'

/** What the admin reads when the API refuses: its sentence, plus the 400's own text. */
function describeApiError(err: unknown): string {
  const base = mapApiError(err, 'Não foi possível guardar o anúncio.')
  if (err instanceof ApiError && (err.status === 400 || err.status === 422) && err.message)
    return `${base} (${err.message})`
  return base
}

export function AdFormPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id

  const { ad, isLoading, error } = useAdDetail(id)
  const { createAd, updateAd, setAdStatus } = useAdActions()

  const [form, setForm] = useState<AdFormState>(() => emptyAdForm())
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState<AdStatus | null>(null)
  const [apiError, setApiError] = useState<string>()
  const [previewOpen, setPreviewOpen] = useState(false)
  const summaryRef = useRef<HTMLDivElement>(null)
  // The folder in Storage: the ad's id on edit, or an id made when the form opens.
  const createKey = useRef(globalThis.crypto.randomUUID())
  const storageKey = id ?? createKey.current

  // Load the ad into the form once per id: a refetch must not erase what is being typed.
  const loadedFor = useRef<string | null>(null)
  useEffect(() => {
    if (isEdit && ad && loadedFor.current !== ad.id) {
      loadedFor.current = ad.id
      setForm(adToFormState(ad))
    }
  }, [isEdit, ad])

  const set: SetField = (key, value) =>
    setForm(prev => ({ ...prev, [key]: value }))

  const promoCheck = usePromoCodeCheck(usesPromoCode(form) ? form.promo_code : '')
  const errors = useMemo(
    () => validateAdForm(form, { promoCodeKnown: promoCheck.known }),
    [form, promoCheck.known]
  )
  const shownErrors = submitted ? errors : {}
  const summary = summariseErrors(shownErrors)
  const preview = useMemo(() => previewFromForm(form), [form])

  const publishable = !isEdit || form.status === 'draft'

  async function save(status: AdStatus) {
    setSubmitted(true)
    setApiError(undefined)
    if (Object.keys(errors).length > 0) {
      // Bring the summary into view so the admin sees why nothing happened.
      window.setTimeout(() => {
        summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        summaryRef.current?.focus()
      }, 0)
      return
    }
    setSaving(status)
    try {
      const payload = buildAdPayload(form, status)
      if (isEdit) {
        const result = await saveEditedAd(id!, payload, ad!.status, status, {
          update: (adId, body) => updateAd.mutateAsync({ id: adId, payload: body }),
          setStatus: (adId, next) => setAdStatus.mutateAsync({ id: adId, status: next })
        })
        if (!result.ok) {
          // The content is saved: the form now shows the ad as it is, so stay on it.
          setApiError(
            `As alterações foram guardadas, mas o estado do anúncio não mudou. ${mapApiError(result.error, 'Tente de novo na página do anúncio.')}`
          )
          window.setTimeout(() => summaryRef.current?.focus(), 0)
          return
        }
        showToast('success', result.message)
        navigate(`${routsNameMain.ads.viewStr}${id}`)
      } else {
        const created = await createAd.mutateAsync(payload)
        showToast(
          'success',
          status === 'active' ? 'Anúncio publicado.' : 'Rascunho guardado.'
        )
        navigate(`${routsNameMain.ads.viewStr}${created.id}`)
      }
    } catch (err) {
      setApiError(describeApiError(err))
      window.setTimeout(() => summaryRef.current?.focus(), 0)
    } finally {
      setSaving(null)
    }
  }

  if (isEdit && isLoading) {
    return (
      <p role="status" className="p-6 text-sm text-gray-500 dark:text-gray-400">
        A carregar o anúncio…
      </p>
    )
  }
  if (isEdit && (error || !ad)) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title="Editar anúncio"
          backTo={routsNameMain.ads.index}
          backLabel="Publicidade"
        />
        <Panel>
          <p role="alert" className="text-sm text-gray-700 dark:text-gray-200">
            {error
              ? 'Não foi possível carregar o anúncio. Verifique a ligação e tente de novo.'
              : 'Anúncio não encontrado. Pode ter sido removido, ou a ligação está incorrecta.'}
          </p>
        </Panel>
      </div>
    )
  }

  const busy = saving !== null
  const actionButtons = publishable ? (
    <>
      <Button
        variant="secondary"
        icon={<Save size={16} aria-hidden="true" />}
        loading={saving === 'draft'}
        disabled={busy}
        onClick={() => void save('draft')}
      >
        Guardar rascunho
      </Button>
      <Button
        icon={<Send size={16} aria-hidden="true" />}
        loading={saving === 'active'}
        disabled={busy}
        onClick={() => void save('active')}
      >
        Publicar
      </Button>
    </>
  ) : (
    <>
      {form.status === 'paused' && (
        <Button
          variant="secondary"
          loading={saving === 'active'}
          disabled={busy}
          onClick={() => void save('active')}
        >
          Guardar e activar
        </Button>
      )}
      <Button
        icon={<Save size={16} aria-hidden="true" />}
        loading={saving === form.status}
        disabled={busy}
        onClick={() => void save(form.status)}
      >
        Guardar alterações
      </Button>
    </>
  )

  return (
    <div className="flex w-full flex-col gap-4 pb-20">
      <PageHeader
        title={isEdit ? `Editar ${ad?.internal_name ?? 'anúncio'}` : 'Novo anúncio'}
        description={
          isEdit
            ? 'Altere o conteúdo, o público e o calendário. A pré-visualização mostra o resultado na app.'
            : 'Escolha o tipo, escreva o conteúdo e veja ao lado como fica na app do passageiro.'
        }
        breadcrumbs={[
          { label: 'Promoções' },
          { label: 'Publicidade', to: routsNameMain.ads.index },
          { label: isEdit ? 'Editar' : 'Novo anúncio' }
        ]}
        backTo={
          isEdit ? `${routsNameMain.ads.viewStr}${id}` : routsNameMain.ads.index
        }
        backLabel={isEdit ? 'Anúncio' : 'Publicidade'}
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate(-1)} disabled={busy}>
              Cancelar
            </Button>
            {actionButtons}
          </>
        }
      />

      {(summary.length > 0 || apiError) && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:border-red-900 dark:bg-red-900/30 dark:text-red-200"
        >
          {apiError && <p className="font-medium">{apiError}</p>}
          {summary.length > 0 && (
            <>
              <p className="font-medium">
                {summary.length === 1
                  ? 'Falta corrigir 1 campo:'
                  : `Faltam corrigir ${summary.length} campos:`}
              </p>
              <ul className="mt-1 list-disc pl-5">
                {summary.map(line => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23.5rem]">
        <form
          id="ad-form"
          noValidate
          onSubmit={e => {
            e.preventDefault()
            void save(publishable ? 'draft' : form.status)
          }}
          className="flex min-w-0 flex-col gap-4"
        >
          {/* Narrow screens: the preview folds away above the form. */}
          <div className="xl:hidden">
            <Panel>
              <button
                type="button"
                aria-expanded={previewOpen}
                aria-controls="ad-preview-mobile"
                onClick={() => setPreviewOpen(v => !v)}
                className="flex w-full items-center justify-between gap-3 rounded text-left text-lg font-semibold text-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:text-light"
              >
                <span className="inline-flex items-center gap-2">
                  <Eye size={18} aria-hidden="true" />
                  Pré-visualização
                </span>
                <ChevronDown
                  size={18}
                  aria-hidden="true"
                  className={previewOpen ? 'rotate-180 transition-transform' : 'transition-transform'}
                />
              </button>
              {previewOpen && (
                <div id="ad-preview-mobile">
                  <AdPhonePreview data={preview} />
                </div>
              )}
            </Panel>
          </div>

          <TypeSection form={form} set={set} />
          <ContentSection form={form} set={set} errors={shownErrors} storageKey={storageKey} />
          <TypeSpecificSection form={form} set={set} errors={shownErrors} storageKey={storageKey} />
          <AudienceSection form={form} set={set} errors={shownErrors} />
          <ScheduleSection form={form} set={set} errors={shownErrors} />

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => navigate(-1)} disabled={busy}>
              Cancelar
            </Button>
            {actionButtons}
          </div>
        </form>

        <aside className="hidden xl:sticky xl:top-4 xl:block" aria-label="Pré-visualização">
          <Panel
            title="Pré-visualização"
            description="Como o anúncio aparece na app do passageiro."
          >
            <AdPhonePreview data={preview} />
          </Panel>
        </aside>
      </div>
    </div>
  )
}
