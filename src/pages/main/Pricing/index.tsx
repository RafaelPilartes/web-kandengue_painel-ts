import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ChevronRight,
  Plus,
  SlidersHorizontal
} from 'lucide-react'
import { DataRow, DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SelectField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { StatCard } from '@/components/ui/stat-card'
import { routsNameMain } from '@/constants/routsName'
import {
  useAdminRegionsViewModel,
  usePricingProfilesViewModel
} from '@/viewModels/PricingViewModel'
import {
  PRICING_SERVICES,
  buildRegionSummaries,
  buildServiceComparison,
  groupRegionSummaries,
  orphanProfiles,
  serviceKey,
  summariseAll,
  type RegionServiceCell,
  type RegionSummary
} from '@/utils/pricingByRegion'
import { ProfileDetailDrawer, bandSummary, serviceLabel } from './ProfileDetailDrawer'
import { formatKwanza } from '@/utils/number'
import type { PricingProfileInterface } from '@rafaelpilartes/kandengue-shared/interfaces'

/**
 * Prices, grouped by province.
 *
 * ⚠️ **The grouping is presentation only.** A profile is still one document
 * per region × ride × vehicle, written by the API — decided on 2026-10-23.
 * The arranging and counting live in `utils/pricingByRegion.ts`, which is
 * pure and has tests; this file is the markup.
 *
 * Which of the three views is on screen comes from the URL, not from state:
 * `?region=` opens one province, `?service=` compares one service across all
 * of them, neither shows the province list. That is what makes a province
 * shareable as a link and the browser's back button work.
 */

/** The human name of an operating area. */
const GROUP_LABELS: Record<string, string> = {
  'grande-luanda': 'Grande Luanda'
}

function groupLabel(key: string): string {
  return (
    GROUP_LABELS[key] ??
    // A group that nobody has named yet still reads better than its key.
    key.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase())
  )
}

/** Base price of the first band, and how many more bands the detail has. */
function BasePrice({ profile }: { profile: PricingProfileInterface }) {
  const extra = profile.rate_bands.length - 1
  return (
    <div className="flex flex-col text-sm">
      <span>{bandSummary(profile.rate_bands, 0)}</span>
      {extra > 0 && (
        <span className="text-xs text-gray-500 dark:text-gray-400">
          +{extra} {extra === 1 ? 'faixa' : 'faixas'}
        </span>
      )}
    </div>
  )
}

const NONE = <span className="text-gray-400">—</span>

function StateBadge({ cell }: { cell: RegionServiceCell }) {
  if (!cell.profile) return <Badge tone="neutral">Sem perfil</Badge>
  return (
    <Badge tone={cell.active ? 'success' : 'warning'}>
      {cell.active ? 'Activo' : 'Inactivo'}
    </Badge>
  )
}

function ReviewBadge() {
  return (
    <Badge tone="warning">
      <AlertTriangle size={12} aria-hidden="true" /> Preços por rever
    </Badge>
  )
}

// The region travels in the query string: without it the form opens on
// `DEFAULT_REGION` and a profile for Benguela would quietly be created for
// Luanda — the one mistake this screen exists to prevent.
const createUrl = (regionCode: string, cell: RegionServiceCell) =>
  `${routsNameMain.pricing.profileCreate}?region=${encodeURIComponent(regionCode)}&ride=${cell.ride_type}&vehicle=${cell.vehicle_type}`

/** The create link of a service that has no profile yet; nothing for one that has. */
function CellAction({
  regionCode,
  cell
}: {
  regionCode: string
  cell: RegionServiceCell
}) {
  if (cell.profile) return null
  return (
    <Link
      to={createUrl(regionCode, cell)}
      className="inline-flex items-center gap-1 rounded text-xs font-medium text-gray-600 hover:text-primary-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:text-gray-300"
    >
      <Plus size={12} aria-hidden="true" /> Criar perfil
    </Link>
  )
}

function ProvisionalBadge() {
  return (
    <span
      title="Código atribuído por nós: a ISO 3166-2:AO ainda não reflecte a divisão de 2024"
      className="inline-flex"
    >
      <Badge tone="info">Código provisório</Badge>
    </span>
  )
}

const dateLabel = (d?: Date) =>
  d
    ? d.toLocaleDateString('pt-AO', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

const MINIMUM = (profile?: PricingProfileInterface) =>
  profile && profile.min_fare > 0 ? formatKwanza(profile.min_fare) : '—'

const COMPARISON_COLUMNS: DataTableColumn[] = [
  { key: 'region', header: 'Província', width: 'min-w-[12rem]', mobile: 'title' },
  { key: 'state', header: 'Estado', width: 'min-w-[8rem]' },
  { key: 'base', header: 'Preço base', width: 'min-w-[14rem]' },
  { key: 'min', header: 'Mínimo', width: 'min-w-[6rem]', mobileLabel: true },
  { key: 'version', header: 'Versão', width: 'min-w-[5rem]' },
  { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[6rem]' }
]

const REGION_COLUMNS: DataTableColumn[] = [
  { key: 'service', header: 'Serviço', width: 'min-w-[12rem]', mobile: 'title' },
  { key: 'state', header: 'Estado', width: 'min-w-[8rem]' },
  { key: 'base', header: 'Preço base', width: 'min-w-[14rem]' },
  { key: 'min', header: 'Mínimo', width: 'min-w-[6rem]', mobileLabel: true },
  { key: 'version', header: 'Versão · Actualizado', width: 'min-w-[9rem]' },
  { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[6rem]' }
]

export function PricingProfilesPage() {
  const [search, setSearch] = useSearchParams()
  const { profiles, loading: loadingProfiles } = usePricingProfilesViewModel()
  const {
    regions,
    loading: loadingRegions,
    error: regionsError
  } = useAdminRegionsViewModel()

  const loading = loadingProfiles || loadingRegions
  const [openProfileId, setOpenProfileId] = useState<string | null>(null)

  const summaries = useMemo(
    () => buildRegionSummaries(regions, profiles),
    [regions, profiles]
  )
  const groups = useMemo(() => groupRegionSummaries(summaries), [summaries])
  const totals = useMemo(() => summariseAll(summaries), [summaries])
  const orphans = useMemo(
    () => orphanProfiles(regions, profiles),
    [regions, profiles]
  )

  const selectedRegionCode = search.get('region')
  const selectedServiceKey = search.get('service')

  const selectedRegion: RegionSummary | null = useMemo(
    () =>
      selectedRegionCode
        ? (summaries.find(s => s.region.code === selectedRegionCode) ?? null)
        : null,
    [summaries, selectedRegionCode]
  )

  const selectedService = useMemo(
    () =>
      selectedServiceKey
        ? (PRICING_SERVICES.find(s => serviceKey(s) === selectedServiceKey) ??
          null)
        : null,
    [selectedServiceKey]
  )

  const comparison = useMemo(
    () =>
      selectedService ? buildServiceComparison(summaries, selectedService) : [],
    [summaries, selectedService]
  )

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(search)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearch(next)
  }

  const navigate = useNavigate()
  const openProfile = openProfileId
    ? (profiles.find(p => p.id === openProfileId) ?? null)
    : null
  const openCell = openProfile
    ? summaries
        .find(s => s.region.code === openProfile.region)
        ?.cells.find(c => c.profile?.id === openProfile.id)
    : undefined
  const openRegionName =
    summaries.find(s => s.region.code === openProfile?.region)?.region.name ??
    openProfile?.region ??
    ''
  /** A row with a profile opens its detail; one without goes to "Criar perfil". */
  const rowOpener = (regionCode: string, cell: RegionServiceCell) => () =>
    cell.profile
      ? setOpenProfileId(cell.profile.id)
      : navigate(createUrl(regionCode, cell))
  const headerActions = (
    <>
      <Button
        variant="secondary"
        icon={<SlidersHorizontal size={16} aria-hidden="true" />}
        onClick={() => navigate(routsNameMain.pricing.rules)}
      >
        Regras de acréscimo
      </Button>
      <Button
        icon={<Plus size={16} aria-hidden="true" />}
        onClick={() => navigate(routsNameMain.pricing.profileCreate)}
      >
        Criar perfil
      </Button>
    </>
  )

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title={
          selectedRegion
            ? `Preços — ${selectedRegion.region.name}`
            : 'Perfis de preço'
        }
        description={
          selectedRegion
            ? 'Um perfil por serviço. Só os activos entram na cotação desta província.'
            : 'A região de uma corrida é a província da recolha. Cada província tem os seus perfis, e só os activos entram na cotação.'
        }
        breadcrumbs={[
          { label: 'Preços' },
          ...(selectedRegion
            ? [
                { label: 'Perfis de preço', to: routsNameMain.pricing.profiles },
                { label: selectedRegion.region.name }
              ]
            : [{ label: 'Perfis de preço' }])
        ]}
        backTo={selectedRegion ? routsNameMain.pricing.profiles : undefined}
        backLabel="Todas as províncias"
        status={
          selectedRegion?.region.provisional ? <ProvisionalBadge /> : undefined
        }
        actions={headerActions}
      />

      {regionsError && (
        <div role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-800 dark:bg-red-900/20 dark:text-red-200">
          Não foi possível carregar as províncias: {(regionsError as Error).message}.
          Sem elas não há como agrupar os preços — os perfis continuam a existir.
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-6" aria-busy="true">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="h-24 animate-pulse rounded-md bg-gray-200 dark:bg-gray-700" />
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Totals, so the state of the 21 is one glance and not a count */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Províncias" value={totals.regions} />
            <StatCard label="Com serviço activo" value={totals.regionsWithActive} />
            <StatCard label="Serviços activos" value={totals.active} />
            <StatCard
              label="Preços por rever"
              value={totals.needsReview}
              tone={totals.needsReview > 0 ? 'warning' : 'neutral'}
            />
          </div>

          {/* The service filter: the only view that sees across provinces */}
          <Panel>
            <div className="flex flex-col gap-3 md:flex-row md:items-end">
              <div className="w-full md:max-w-sm">
                <SelectField
                  label="Comparar um serviço entre províncias"
                  value={selectedServiceKey ?? ''}
                  onChange={e => setParam('service', e.target.value || null)}
                  options={PRICING_SERVICES.map(service => ({
                    value: serviceKey(service),
                    label: serviceLabel(service)
                  }))}
                  placeholder="Nenhum — ver por província"
                />
              </div>
              {selectedService && (
                <Button variant="ghost" onClick={() => setParam('service', null)}>
                  Limpar
                </Button>
              )}
            </div>
          </Panel>

          {/* ── The comparison across provinces ───────────────────────────── */}
          {selectedService ? (
            <Panel>
              <DataTable
                caption={`${serviceLabel(selectedService)} em cada província`}
                columns={COMPARISON_COLUMNS}
                state={{ isLoading: false, isError: false, isEmpty: comparison.length === 0 }}
                empty={{ title: 'Sem províncias para comparar' }}
              >
                {comparison.map(({ region, cell }) => (
                  <DataRow
                    key={region.code}
                    onOpen={rowOpener(region.code, cell)}
                    label={`Abrir ${region.name}`}
                  >
                    <td className="px-3 py-3">
                      <div className="text-sm font-semibold text-dark dark:text-light">
                        {region.name}
                      </div>
                      {region.group && (
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {groupLabel(region.group)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-col items-start gap-1.5">
                        <StateBadge cell={cell} />
                        {cell.needsReview && <ReviewBadge />}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {cell.profile ? <BasePrice profile={cell.profile} /> : NONE}
                    </td>
                    <td className="px-3 py-3">{MINIMUM(cell.profile ?? undefined)}</td>
                    <td className="px-3 py-3">
                      {cell.profile ? `v${cell.profile.version}` : '—'}
                    </td>
                    <td className="px-3 py-3">
                      <CellAction regionCode={region.code} cell={cell} />
                    </td>
                  </DataRow>
                ))}
              </DataTable>
            </Panel>
          ) : selectedRegion ? (
            /* ── One province: its services ─────────────────────────────── */
            <>
              {selectedRegion.region.group && (
                <div className="rounded-md border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-800/50 dark:bg-sky-900/20 dark:text-sky-200">
                  <strong>
                    Área de operação: {groupLabel(selectedRegion.region.group)}
                  </strong>
                  <p className="mt-1 text-xs">
                    Uma corrida pode terminar em qualquer província desta área
                    de operação. Os preços, esses, vêm sempre do perfil da
                    província onde a corrida é <strong>recolhida</strong>.
                  </p>
                </div>
              )}

              <Panel>
                <DataTable
                  caption={`Serviços de ${selectedRegion.region.name}`}
                  columns={REGION_COLUMNS}
                  state={{ isLoading: false, isError: false, isEmpty: selectedRegion.cells.length === 0 }}
                  empty={{ title: 'Sem serviços nesta província' }}
                >
                  {selectedRegion.cells.map(cell => (
                    <DataRow
                      key={serviceKey(cell)}
                      onOpen={rowOpener(selectedRegion.region.code, cell)}
                      label={`Abrir ${serviceLabel(cell)}`}
                    >
                      <td className="px-3 py-3 text-sm font-semibold text-dark dark:text-light">
                        {serviceLabel(cell)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-col items-start gap-1.5">
                          <StateBadge cell={cell} />
                          {cell.needsReview && <ReviewBadge />}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        {cell.profile ? <BasePrice profile={cell.profile} /> : NONE}
                      </td>
                      <td className="px-3 py-3">{MINIMUM(cell.profile ?? undefined)}</td>
                      <td className="px-3 py-3 text-xs">
                        {cell.profile ? (
                          <>
                            v{cell.profile.version} · {dateLabel(cell.profile.updated_at)}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <CellAction regionCode={selectedRegion.region.code} cell={cell} />
                      </td>
                    </DataRow>
                  ))}
                </DataTable>
              </Panel>
            </>
          ) : (
            /* ── The province list, by operating area ───────────────────── */
            <div className="flex flex-col gap-4">
              {summaries.length === 0 && (
                <Panel>
                  <p className="text-center text-sm text-gray-600 dark:text-gray-300">
                    Não há províncias na tabela. Sem elas a cotação recusa tudo —
                    é o script <span className="font-mono">seed-regions</span> que
                    as cria.
                  </p>
                </Panel>
              )}

              {groups.map(group => {
                const isArea = group.key !== null && group.members.length > 1

                return (
                  <section
                    key={group.key ?? group.members[0]?.region.code}
                    className={
                      isArea
                        ? 'flex flex-col gap-3 rounded-md border border-sky-200 bg-sky-50/50 p-4 dark:border-sky-800/60 dark:bg-sky-900/10'
                        : 'flex flex-col'
                    }
                  >
                    {isArea && (
                      <header>
                        <h2 className="text-sm font-bold text-sky-900 dark:text-sky-200">
                          Área de operação: {groupLabel(group.key as string)}
                        </h2>
                        <p className="text-xs text-sky-800 dark:text-sky-300">
                          Estas províncias contam como uma só para o destino de
                          uma corrida — é o que torna o aeroporto de Luanda
                          servível, por ficar em Icolo e Bengo. Os preços
                          continuam a ser os da província da recolha.
                        </p>
                      </header>
                    )}

                    <div className="flex flex-col gap-2">
                      {group.members.map(summary => (
                        <Link
                          key={summary.region.code}
                          to={`${routsNameMain.pricing.profiles}?region=${encodeURIComponent(summary.region.code)}`}
                          className="group flex items-center justify-between gap-4 rounded-md bg-light p-4 transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-200 dark:bg-dark"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-dark dark:text-light">
                                {summary.region.name}
                              </span>
                              {summary.region.provisional && <ProvisionalBadge />}
                            </div>
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                              {summary.activeCount} de {summary.cells.length}{' '}
                              serviços activos
                              {summary.missingCount > 0 &&
                                ` · ${summary.missingCount} sem perfil`}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-3">
                            {summary.needsReviewCount > 0 && (
                              <Badge tone="warning">
                                <AlertTriangle size={12} aria-hidden="true" />
                                {summary.needsReviewCount} por rever
                              </Badge>
                            )}
                            <Badge tone={summary.activeCount > 0 ? 'success' : 'neutral'}>
                              {summary.activeCount > 0 ? 'Em serviço' : 'Sem serviço'}
                            </Badge>
                            <ChevronRight
                              size={16}
                              className="text-gray-400 group-hover:text-primary-300"
                              aria-hidden="true"
                            />
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>
                )
              })}

              {/*
               * Profiles under a code the province table does not know. Normally
               * empty — but a price that is invisible is how one nobody meant to
               * leave live stays live.
               */}
              {orphans.length > 0 && (
                <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 dark:border-red-800/50 dark:bg-red-900/20">
                  <p className="text-sm font-semibold text-red-800 dark:text-red-200">
                    {orphans.length} perfil(is) numa região que não está na
                    tabela das províncias
                  </p>
                  <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                    Não aparecem em nenhuma província acima. Ou o código está
                    errado no perfil, ou falta a província na tabela.
                  </p>
                  <ul className="mt-2 flex flex-col gap-1">
                    {orphans.map(profile => (
                      <li key={profile.id} className="text-xs">
                        <Link
                          to={`${routsNameMain.pricing.profileEditStr}${profile.id}`}
                          className="font-medium text-red-800 hover:underline dark:text-red-200"
                        >
                          {profile.region} · {serviceLabel(profile)}
                        </Link>
                        <span className="text-red-700 dark:text-red-300">
                          {' '}
                          · {profile.active ? 'activo' : 'inactivo'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {openProfile && (
        <ProfileDetailDrawer
          profile={openProfile}
          regionName={openRegionName}
          needsReview={!!openCell?.needsReview}
          onClose={() => setOpenProfileId(null)}
        />
      )}
    </div>
  )
}
