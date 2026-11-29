import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BarChart3, Copy, Edit2, FileText, Eye, MousePointerClick, Percent, Zap, CheckCircle2 } from 'lucide-react'
import {
  AD_APP_TARGET_LABELS,
  AD_STORY_SLIDE_DEFAULT_MS
} from '@rafaelpilartes/kandengue-shared/constants'
import { adRate } from '@rafaelpilartes/kandengue-shared/functions'
import { routsNameMain } from '@/constants/routsName'
import type { AdEntity } from '@/core/entities/Ad'
import { AdPhonePreview } from '@/components/ads/AdPhonePreview'
import { previewFromAd } from '@/components/ads/adPreviewData'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DetailPage } from '@/components/ui/detail-page'
import { Section } from '@/components/ui/panel'
import { StatCard } from '@/components/ui/stat-card'
import { StatusBadge } from '@/components/ui/status-badge'
import { DetailTabs } from '@/components/ui/tabs'
import { useConfirm } from '@/hooks/useConfirm'
import { mapApiError } from '@/helpers/apiError'
import { showToast } from '@/utils/toasts'
import { formatLuandaDateTime } from '@/utils/luandaTime'
import {
  useAdActions,
  useAdDetail,
  useAdRegions,
  usePromoCodeLookup
} from '@/viewModels/AdViewModel'
import {
  formatPromotionValue,
  promotionStatusKey
} from '@/pages/main/Promotions/promotionStatus'
import { AdStatsTab } from './AdStatsTab'
import { describeAudience } from './adAudience'
import { formatCount, formatPeriod, formatRate } from './adFormat'
import { buildDuplicatePayload } from './adFormModel'
import { describeVisibility, statusActionsFor } from './adStatus'
import { describeEndCta } from './adSummary'

const STATUS_DONE: Record<string, string> = {
  active: 'Anúncio activado.',
  paused: 'Anúncio em pausa.',
  draft: 'Anúncio voltou a rascunho.',
  archived: 'Anúncio arquivado.'
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-sm text-gray-500 dark:text-gray-400">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-dark dark:text-light">
        {children}
      </dd>
    </div>
  )
}

const NONE = <span className="text-gray-400">—</span>

function PromoSummary({ code }: { code: string }) {
  const lookup = usePromoCodeLookup(code)
  const found = lookup.data
  return (
    <>
      <Row label="Código">
        <span className="font-mono font-semibold tracking-wider">{code || '—'}</span>
      </Row>
      <Row label="Promoção">
        {lookup.isLoading ? (
          <span className="text-gray-500">A verificar…</span>
        ) : found ? (
          <span className="inline-flex flex-wrap items-center gap-2">
            Desconto de {formatPromotionValue(found)}
            <StatusBadge domain="promotion" value={promotionStatusKey(found)} />
          </span>
        ) : lookup.isError ? (
          <span className="text-red-600 dark:text-red-400">Não foi possível verificar.</span>
        ) : (
          <span className="text-red-600 dark:text-red-400">Este código já não existe.</span>
        )}
      </Row>
    </>
  )
}

function SummaryTab({ ad }: { ad: AdEntity }) {
  const regions = useAdRegions()
  const names = new Map((regions.data ?? []).map(r => [r.code, r.name]))
  const visibility = describeVisibility(ad, new Date())
  const { stats_total: total } = ad
  const isStory = ad.type === 'story'

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23.5rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <div
          className={
            isStory
              ? 'grid grid-cols-2 gap-4 lg:grid-cols-5'
              : 'grid grid-cols-2 gap-4 lg:grid-cols-4'
          }
        >
          <StatCard label="Vistas" value={formatCount(total.views)} hint="Desde o início" icon={<Eye size={18} />} />
          <StatCard label="Cliques" value={formatCount(total.clicks)} icon={<MousePointerClick size={18} />} />
          <StatCard
            label="CTR"
            value={formatRate(adRate(total.clicks, total.views))}
            icon={<Percent size={18} />}
            tone="brand"
          />
          <StatCard label="Cliques na acção" value={formatCount(total.cta_clicks)} icon={<Zap size={18} />} />
          {isStory && (
            <StatCard
              label="Histórias vistas até ao fim"
              value={formatCount(total.story_completions)}
              icon={<CheckCircle2 size={18} />}
            />
          )}
        </div>

        <Section title="Conteúdo">
          <dl className="flex flex-col gap-3">
            <Row label="Nome interno">{ad.internal_name}</Row>
            <Row label="Título">{ad.title}</Row>
            <Row label="Subtítulo">{ad.subtitle || NONE}</Row>
            <Row label="Texto do detalhe">
              {ad.body ? <span className="whitespace-pre-line">{ad.body}</span> : NONE}
            </Row>
            <Row label="Texto do botão">{ad.cta_label}</Row>
            <Row label="Cor de fundo">
              {ad.bg_color ? (
                <span className="inline-flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded border border-gray-300"
                    style={{ backgroundColor: ad.bg_color }}
                  />
                  <span className="font-mono uppercase">{ad.bg_color}</span>
                </span>
              ) : (
                NONE
              )}
            </Row>
            <Row label="Tom do texto">{ad.text_tone === 'light' ? 'Claro' : 'Escuro'}</Row>
            <Row label="Imagem do cartão">
              <img
                src={ad.card_image.url}
                alt={`Imagem do cartão de ${ad.title}`}
                className="aspect-[2/1] w-full max-w-[18rem] rounded-lg border border-gray-200 bg-gray-100 object-cover dark:border-gray-700 dark:bg-gray-800"
              />
              <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                {ad.card_image.width}×{ad.card_image.height} px
              </span>
            </Row>
          </dl>
        </Section>

        {ad.type === 'promo_code' && (
          <Section title="Código promocional">
            <dl className="flex flex-col gap-3">
              <PromoSummary code={ad.promo_code ?? ''} />
            </dl>
          </Section>
        )}
        {ad.type === 'app_screen' && (
          <Section title="Ecrã de destino">
            <dl className="flex flex-col gap-3">
              <Row label="Abre">{ad.target ? AD_APP_TARGET_LABELS[ad.target] : NONE}</Row>
            </dl>
          </Section>
        )}
        {ad.type === 'partner' && ad.sponsor && (
          <Section title="Patrocinador">
            <dl className="flex flex-col gap-3">
              <Row label="Nome">{ad.sponsor.name}</Row>
              <Row label="Logótipo">
                {ad.sponsor.logo ? (
                  <img
                    src={ad.sponsor.logo.url}
                    alt={`Logótipo de ${ad.sponsor.name}`}
                    className="h-16 w-16 rounded-full border border-gray-200 bg-white object-contain p-1 dark:border-gray-700"
                  />
                ) : (
                  NONE
                )}
              </Row>
              <Row label="Site">{ad.sponsor.website || NONE}</Row>
              <Row label="WhatsApp">{ad.sponsor.whatsapp || NONE}</Row>
              <Row label="Telefone">{ad.sponsor.phone || NONE}</Row>
            </dl>
          </Section>
        )}
        {isStory && (
          <Section title="História">
            <dl className="flex flex-col gap-3">
              <Row label="Diapositivos">
                <ol className="flex flex-wrap gap-3">
                  {(ad.slides ?? []).map((slide, i) => (
                    <li key={`${i}-${slide.image.path}`} className="flex flex-col items-center gap-1">
                      <img
                        src={slide.image.url}
                        alt={`Diapositivo ${i + 1}`}
                        className="aspect-[9/16] w-20 rounded-lg border border-gray-200 bg-gray-100 object-cover dark:border-gray-700 dark:bg-gray-800"
                      />
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {i + 1} · {(slide.duration_ms ?? AD_STORY_SLIDE_DEFAULT_MS) / 1000} s
                      </span>
                    </li>
                  ))}
                </ol>
              </Row>
              <Row label="Acção final">{describeEndCta(ad.end_cta, ad.promo_code)}</Row>
              {ad.end_cta?.kind === 'apply_promo' && (
                <PromoSummary code={ad.promo_code ?? ''} />
              )}
            </dl>
          </Section>
        )}

        <Section title="Público">
          <p className="text-sm text-dark dark:text-light">
            {describeAudience(ad.audience, names)}
          </p>
        </Section>

        <Section title="Calendário e prioridade">
          <dl className="flex flex-col gap-3">
            <Row label="Agora">
              <Badge tone={visibility.tone}>{visibility.label}</Badge>
            </Row>
            <Row label="Início">{formatLuandaDateTime(ad.start_at)}</Row>
            <Row label="Fim">{formatLuandaDateTime(ad.end_at)}</Row>
            <Row label="Prioridade">{ad.priority}</Row>
            <Row label="Criado em">{formatLuandaDateTime(ad.created_at)}</Row>
            {ad.updated_at && <Row label="Actualizado em">{formatLuandaDateTime(ad.updated_at)}</Row>}
          </dl>
          <p className="text-xs text-gray-500 dark:text-gray-400">Horas de Luanda.</p>
        </Section>
      </div>

      <Section
        title="Pré-visualização"
        description="Como o anúncio aparece na app do passageiro."
        className="xl:sticky xl:top-4"
      >
        <AdPhonePreview data={previewFromAd(ad)} />
      </Section>
    </div>
  )
}

export function AdDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const { ad, isLoading, error, refetch } = useAdDetail(id)
  const { createAd, setAdStatus } = useAdActions()
  const [duplicating, setDuplicating] = useState(false)
  const [changingTo, setChangingTo] = useState<string | null>(null)

  async function changeStatus(to: ReturnType<typeof statusActionsFor>[number]) {
    if (!ad) return
    const ok = await confirm({
      title: to.confirmTitle(ad.internal_name),
      description: to.confirmDescription,
      confirmLabel: to.label,
      tone: to.tone
    })
    if (ok !== true) return
    setChangingTo(to.to)
    try {
      await setAdStatus.mutateAsync({ id: ad.id, status: to.to })
      showToast('success', STATUS_DONE[to.to] ?? 'Estado actualizado.')
    } catch (err) {
      showToast('error', mapApiError(err, 'Não foi possível mudar o estado.'))
    } finally {
      setChangingTo(null)
    }
  }

  async function duplicate() {
    if (!ad) return
    setDuplicating(true)
    try {
      const created = await createAd.mutateAsync(buildDuplicatePayload(ad))
      showToast('success', 'Cópia criada em rascunho.')
      navigate(routsNameMain.ads.editStr(created.id))
    } catch (err) {
      showToast('error', mapApiError(err, 'Não foi possível duplicar o anúncio.'))
    } finally {
      setDuplicating(false)
    }
  }

  const busy = changingTo !== null || duplicating

  return (
    <DetailPage
      title={ad?.title ?? 'Anúncio'}
      backTo={routsNameMain.ads.index}
      backLabel="Publicidade"
      breadcrumbs={[
        { label: 'Promoções' },
        { label: 'Publicidade', to: routsNameMain.ads.index },
        { label: ad?.internal_name ?? 'Anúncio' }
      ]}
      status={ad && <StatusBadge domain="adStatus" value={ad.status} />}
      meta={
        ad && (
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge domain="adType" value={ad.type} />
            <span>{ad.internal_name}</span>
            <span aria-hidden="true">·</span>
            <span>{formatPeriod(ad.start_at, ad.end_at)}</span>
          </span>
        )
      }
      actions={
        ad && (
          <>
            {statusActionsFor(ad.status).map(action => (
              <Button
                key={action.to}
                variant={action.tone === 'danger' ? 'danger' : 'secondary'}
                loading={changingTo === action.to}
                disabled={busy}
                onClick={() => void changeStatus(action)}
              >
                {action.label}
              </Button>
            ))}
            <Button
              variant="secondary"
              icon={<Copy size={16} aria-hidden="true" />}
              loading={duplicating}
              disabled={busy}
              onClick={() => void duplicate()}
            >
              Duplicar
            </Button>
            <Link
              to={routsNameMain.ads.editStr(ad.id)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary-200 px-4 text-sm font-medium text-white transition-colors hover:bg-primary-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200"
            >
              <Edit2 size={16} aria-hidden="true" />
              Editar
            </Link>
          </>
        )
      }
      loading={isLoading}
      loadingLabel="A carregar o anúncio…"
      error={error ? { onRetry: () => void refetch() } : undefined}
      notFound={!isLoading && !ad}
      notFoundTitle="Anúncio não encontrado"
    >
      {ad && (
        <DetailTabs
          defaultValue="summary"
          tabs={[
            {
              value: 'summary',
              label: 'Resumo',
              icon: <FileText size={16} aria-hidden="true" />,
              content: <SummaryTab ad={ad} />
            },
            {
              value: 'stats',
              label: 'Estatísticas',
              icon: <BarChart3 size={16} aria-hidden="true" />,
              content: <AdStatsTab ad={ad} />
            }
          ]}
        />
      )}
    </DetailPage>
  )
}
