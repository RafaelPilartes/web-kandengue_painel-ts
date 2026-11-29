// pages/reports/RidesReports.tsx
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { CopyIdButton } from "@/components/CopyIdButton";
import { StatCard } from "@/components/ui/stat-card";
import { useChartOptions } from "@/hook/useChartTheme";
import { routsNameMain } from "@/constants/routsName";
import { useRidePickups } from "@/viewModels/RideViewModel";
import { useDailyMetrics } from "@/viewModels/useDailyMetrics";
import { useEntitiesByIds } from "@/hooks/useEntitiesByIds";
import { formatAmount, formatKwanza } from "@/utils/number";
import { Bar, Line, Pie } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
  type ChartOptions,
} from "chart.js";
import { rideStatusOptions, rideTypeOptions } from "@/data/selectOption";
import { SelectSearchableCustom } from "@/components/selects/SelectSearchableCustom";
import { DatePickerCustom } from "@/components/selects/DatePickerCustom";
import {
  addDays,
  luandaDayOf,
  luandaDayRange,
} from "@rafaelpilartes/kandengue-shared/functions";
import {
  RIDE_TYPES,
  type RideStatusType,
  type RideType,
} from "@rafaelpilartes/kandengue-shared/enums";
import { RIDE_STATUSES } from "@/constants/rideStatus";
import {
  byMonth,
  latestComputedAt,
  summaryGapWarning,
  summaryGaps,
  updatedAtLabel,
  sumDays,
  sumMap,
  topDrivers as rankTopDrivers,
} from "@/utils/dailyMetrics";
import { monthSeries } from "@/utils/dailyCharts";
import { SummaryStatus } from "@/components/ui/summary-state";
import { getRideStatusLabel, getRideTypeLabel } from "@/utils/gettersLabels";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { customPickupIcon } from "@/data/customPickupIcon";
// Registrar chart.js
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  PointElement,
  LineElement,
);

/** The daily summaries cover at most this many days at once. */
const MAX_RANGE_DAYS = 399;

/** 'YYYY-MM-DD' to a number of days, for comparing two Luanda days. */
const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

export function MetricsPage() {
  const today = useMemo(() => luandaDayOf(new Date()), []);

  // 📌 Filtros locais — as datas são dias de Luanda ('YYYY-MM-DD').
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedDateStart, setSelectedDateStart] = useState<string>(() =>
    addDays(today, -30),
  );
  const [selectedDateEnd, setSelectedDateEnd] = useState<string>(today);

  const status = (statusFilter || "all") as "all" | RideStatusType;
  const type = (typeFilter || "all") as "all" | RideType;

  // A cleared or inverted range falls back to something readable instead of
  // reading nothing; a range wider than the summaries allow is clamped.
  const { fromDay, toDay, clamped } = useMemo(() => {
    let from = selectedDateStart || addDays(today, -30);
    let to = selectedDateEnd || today;
    if (from > to) [from, to] = [to, from];
    const tooWide = dayNumber(to) - dayNumber(from) > MAX_RANGE_DAYS;
    return {
      fromDay: tooWide ? addDays(to, -MAX_RANGE_DAYS) : from,
      toDay: to,
      clamped: tooWide,
    };
  }, [selectedDateStart, selectedDateEnd, today]);

  const summaries = useDailyMetrics(fromDay, toDay);
  const { docs, isLoading: isLoadingSummaries } = summaries;
  // Until the summaries are real, every figure derived from them is a dash:
  // a total that failed or is still loading must not read as 0.
  const notReady = isLoadingSummaries || summaries.isError;
  const dash = <T,>(value: T): T | string => (notReady ? "—" : value);
  const computedAt = latestComputedAt(docs);

  // The pickup map reads rides, capped; everything else is a summary.
  const pickupRange = useMemo(
    () => ({
      gte: luandaDayRange(fromDay).start,
      lt: luandaDayRange(toDay).end,
    }),
    [fromDay, toDay],
  );
  const { data: pickupRides = [] } = useRidePickups(pickupRange);

  // The screen lives under "Financeiro" since 2026-10-31; the trail says so.
  const namePageReportsDetails = "Relatórios de corridas";

  const itemsBreadcrumbs = [
    { label: "Início", to: routsNameMain.home },
    { label: "Financeiro" },
    { label: namePageReportsDetails },
  ];

  /* -----------------------------
       Totals from the summaries.
       The status filter picks the "how many rides" series; the type filter
       picks the series of completed rides and the money. The summaries have
       no status x type cross, so the two never combine.
       ----------------------------- */
  const metrics = useMemo(() => {
    const byStatus = sumMap(docs, "rides_created_by_status");
    const completedByType = sumMap(docs, "rides_completed_by_type");
    const fareByType = sumMap(docs, "fare_total_by_type");

    const totalRides =
      status === "all" ? sumDays(docs, "rides_created") : byStatus[status];
    const completed = sumDays(docs, "rides_completed");
    const completedInScope = type === "all" ? completed : completedByType[type];
    const totalRevenue =
      type === "all" ? sumDays(docs, "fare_total") : fareByType[type];
    const distanceKm = sumDays(docs, "distance_km_total");

    return {
      totalRides,
      completed,
      canceled: sumDays(docs, "rides_canceled"),
      totalRevenue,
      avgTicket: completedInScope === 0 ? 0 : totalRevenue / completedInScope,
      avgDistance: completed === 0 ? 0 : distanceKm / completed,
      breakdownTotals: {
        base: sumDays(docs, "base_fare_total"),
        distance: sumDays(docs, "distance_cost_total"),
        wait: sumDays(docs, "wait_cost_total"),
        insurance: sumDays(docs, "insurance_fee"),
        discount: sumDays(docs, "discount_total"),
      },
      payoutsTotals: {
        driver: sumDays(docs, "driver_earnings"),
        company: sumDays(docs, "company_earnings"),
        pension: sumDays(docs, "pension_fund"),
      },
    };
  }, [docs, status, type]);

  /* -----------------------------
       Charts: rides by month & revenue by month
       ----------------------------- */
  const { ridesByMonthData, revenueByMonthData } = useMemo(() => {
    const rides =
      status !== "all"
        ? byMonth(docs, "rides_created_by_status", status)
        : type !== "all"
          ? byMonth(docs, "rides_completed_by_type", type)
          : byMonth(docs, "rides_created");
    const revenue =
      type === "all"
        ? byMonth(docs, "fare_total")
        : byMonth(docs, "fare_total_by_type", type);

    const ridesSeries = monthSeries(rides, fromDay, toDay);
    const revenueSeries = monthSeries(revenue, fromDay, toDay);

    return {
      ridesByMonthData: {
        labels: ridesSeries.labels,
        datasets: [
          {
            label: "Corridas",
            data: ridesSeries.values,
            tension: 0.3,
            fill: false,
            backgroundColor: "rgba(235, 37, 37, 0.6)",
            borderWidth: 2,
          },
        ],
      },
      revenueByMonthData: {
        labels: revenueSeries.labels,
        datasets: [
          {
            label: "Total pago pelos clientes",
            data: revenueSeries.values,
            backgroundColor: "rgba(37,99,235,0.6)",
            borderWidth: 1,
          },
        ],
      },
    };
  }, [docs, status, type, fromDay, toDay]);

  /* -----------------------------
       Distribution by type & status
       ----------------------------- */
  const ridesByType = useMemo(() => {
    const totals = sumMap(docs, "rides_completed_by_type");
    const types = type === "all" ? RIDE_TYPES : [type];
    return {
      labels: types.map((t) => getRideTypeLabel(t)),
      data: types.map((t) => totals[t]),
    };
  }, [docs, type]);

  const ridesByStatus = useMemo(() => {
    const totals = sumMap(docs, "rides_created_by_status");
    const statuses = (status === "all" ? RIDE_STATUSES : [status]).filter(
      (s) => totals[s] > 0,
    );
    return {
      labels: statuses.map((s) => getRideStatusLabel(s)),
      data: statuses.map((s) => totals[s]),
    };
  }, [docs, status]);

  /* -----------------------------
       Top drivers by revenue (closed days only)
       ----------------------------- */
  const topDrivers = useMemo(() => rankTopDrivers(docs, 10), [docs]);
  const { byId: driversById } = useEntitiesByIds(
    "drivers",
    topDrivers.map((t) => t.driver_id),
  );

  /* -----------------------------
         Map markers (the last 500 pickups of the range)
         ----------------------------- */
  const pickupPoints = useMemo(
    () =>
      pickupRides.map((r) => ({
        lat: r.pickup.latitude,
        lng: r.pickup.longitude,
        name: r.user.name,
        id: r.id,
      })),
    [pickupRides],
  );

  const chartRides = useChartOptions("rides");
  const chartKz = useChartOptions("kz");
  const chartPie = useChartOptions("rides", { legend: true, pie: true });

  const row = "flex items-center justify-between gap-3";
  const rowValue = "font-semibold tabular-nums text-dark dark:text-light";

  return (
    <div className="w-full h-full flex flex-col gap-6">
      <PageHeader
        title="Relatórios de corridas"
        description="Corridas, tarifas e repasses do intervalo escolhido, a partir dos resumos diários."
        breadcrumbs={itemsBreadcrumbs}
      />

      <Panel>
        <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-4 items-end">
          <SelectSearchableCustom
            name="status"
            label="Estado"
            options={rideStatusOptions}
            onOptionChange={(e) => setStatusFilter(e as string)}
          />
          <SelectSearchableCustom
            name="type"
            label="Tipo de serviço"
            options={rideTypeOptions}
            onOptionChange={(e) => setTypeFilter(e as string)}
          />
          <DatePickerCustom
            htmlFor="date-start"
            label="Data de início"
            selectedValue={fromDay}
            onChange={(e) => setSelectedDateStart(e as string)}
          />
          <DatePickerCustom
            htmlFor="date-end"
            label="Data de fim"
            selectedValue={toDay}
            onChange={(e) => setSelectedDateEnd(e as string)}
          />
        </div>
        <div className="flex flex-col gap-1 text-xs text-gray-500 dark:text-gray-400">
          <SummaryStatus
            isLoading={isLoadingSummaries}
            isError={summaries.isError}
            onRetry={() => void summaries.refetch()}
            updated={
              computedAt
                ? updatedAtLabel(computedAt)
                : "Resumos ainda por calcular neste intervalo."
            }
            gapWarning={summaryGapWarning(summaryGaps(docs, fromDay, toDay))}
          />
          {clamped && <p>O intervalo foi reduzido aos últimos 400 dias.</p>}
          {(status !== "all" || type !== "all") && (
            <p>
              O estado escolhe a série de corridas; o tipo escolhe as corridas
              concluídas e o total pago pelos clientes. Tarifas e repasses são
              sempre do total.
            </p>
          )}
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total de corridas"
          value={dash(formatAmount(metrics.totalRides, { decimals: 0 }))}
        />
        <StatCard
          label="Total pago pelos clientes"
          value={dash(formatKwanza(metrics.totalRevenue))}
          tone="brand"
        />
        <StatCard
          label="Valor médio por corrida"
          value={dash(formatKwanza(metrics.avgTicket))}
        />
        <StatCard
          label="Distância média"
          value={dash(`${formatAmount(metrics.avgDistance, { decimals: 2 })} km`)}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Panel title="Tarifas (totais)">
          <ul className="flex flex-col gap-3 text-sm text-gray-600 dark:text-gray-300">
            <li className={row}>
              <span>Base</span>
              <span className={rowValue}>
                {dash(formatKwanza(metrics.breakdownTotals.base))}
              </span>
            </li>
            <li className={row}>
              <span>Distância</span>
              <span className={rowValue}>
                {dash(formatKwanza(metrics.breakdownTotals.distance))}
              </span>
            </li>
            <li className={row}>
              <span>Espera</span>
              <span className={rowValue}>
                {dash(formatKwanza(metrics.breakdownTotals.wait))}
              </span>
            </li>
            <li className={row}>
              <span>Seguro</span>
              <span className={rowValue}>
                {dash(formatKwanza(metrics.breakdownTotals.insurance))}
              </span>
            </li>
            <li className={`${row} border-t border-gray-200 pt-3 dark:border-gray-700`}>
              <span className="font-medium text-primary-300 dark:text-primary-100">
                Descontos
              </span>
              <span className="font-bold tabular-nums text-primary-300 dark:text-primary-100">
                {notReady
                  ? "—"
                  : `- ${formatKwanza(metrics.breakdownTotals.discount)}`}
              </span>
            </li>
          </ul>
        </Panel>

        <Panel title="Repasses">
          <ul className="flex flex-col gap-3 text-sm text-gray-600 dark:text-gray-300">
            <li className={row}>
              <span>Motoristas</span>
              <span className={rowValue}>
                {dash(formatKwanza(metrics.payoutsTotals.driver))}
              </span>
            </li>
            <li className={row}>
              <span>Empresa</span>
              <span className={rowValue}>
                {dash(formatKwanza(metrics.payoutsTotals.company))}
              </span>
            </li>
            <li className={row}>
              <span>Fundo de pensão</span>
              <span className={rowValue}>
                {dash(formatKwanza(metrics.payoutsTotals.pension))}
              </span>
            </li>
          </ul>
        </Panel>

        <Panel title="Estado das corridas">
          <ul className="flex flex-col gap-3">
            <li className="flex items-center justify-between rounded-md border border-gray-200 px-4 py-3 dark:border-gray-700">
              <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
                Concluídas
              </span>
              <span className="text-lg font-bold tabular-nums text-secondary-300 dark:text-secondary-100">
                {dash(formatAmount(metrics.completed, { decimals: 0 }))}
              </span>
            </li>
            <li className="flex items-center justify-between rounded-md border border-gray-200 px-4 py-3 dark:border-gray-700">
              <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
                Canceladas
              </span>
              <span className="text-lg font-bold tabular-nums text-primary-300 dark:text-primary-100">
                {dash(formatAmount(metrics.canceled, { decimals: 0 }))}
              </span>
            </li>
          </ul>
        </Panel>
      </div>

      {/* Charts part 1 — drawn from the summaries, so not while they are missing */}
      {!summaries.isError && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Panel title="Corridas por mês" description="Número de corridas em cada mês do intervalo.">
            <Line
              data={ridesByMonthData}
              options={chartRides as ChartOptions<"line">}
            />
          </Panel>
          <Panel title="Total pago pelos clientes por mês" description="Em kwanzas (Kz), por mês do intervalo.">
            <Bar
              data={revenueByMonthData}
              options={chartKz as ChartOptions<"bar">}
            />
          </Panel>
        </div>
      )}

      {/* Charts part 2 */}
      {!summaries.isError && (
        <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6">
          <Panel title="Corridas por estado" className="md:col-span-1">
            <Pie
              options={chartPie as ChartOptions<"pie">}
              data={{
                labels: ridesByStatus.labels,
                datasets: [
                  {
                    label: "Corridas",
                    data: ridesByStatus.data,
                    backgroundColor: [
                      "#10B981",
                      "#F97316",
                      "#EF4444",
                      "#3B82F6",
                      "#8B5CF6",
                    ],
                    borderWidth: 0,
                  },
                ],
              }}
            />
          </Panel>

          <Panel title="Corridas por tipo de serviço" description="Corridas concluídas no intervalo." className="md:col-span-2">
            <Bar
              data={{
                labels: ridesByType.labels,
                datasets: [
                  {
                    label: "Corridas concluídas",
                    data: ridesByType.data,
                    backgroundColor: [
                      "#00ccff",
                      "#8A2BE2",
                      "#beeaa9",
                      "#724e30",
                      "#F97316",
                    ],
                    borderRadius: 8,
                  },
                ],
              }}
              options={chartRides as ChartOptions<"bar">}
            />
          </Panel>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Panel
          title="Top motoristas"
          description="Pelo total pago pelos clientes, só dias já fechados."
          className="md:col-span-1"
        >
          {summaries.isError ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Não foi possível ler os resumos.
            </p>
          ) : topDrivers.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Sem dados neste intervalo.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {topDrivers.map((driver, index) => (
                <li
                  key={driver.driver_id}
                  className="flex items-center justify-between gap-3 rounded-md border border-gray-200 px-3 py-2 dark:border-gray-700"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${index < 3 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-300"}`}
                    >
                      {index + 1}
                    </span>
                    <span className="truncate text-sm font-semibold text-dark dark:text-light">
                      {driversById.get(driver.driver_id)?.name ??
                        "Motorista sem nome"}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-gray-600 dark:text-gray-300">
                    {formatKwanza(driver.fare_total)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Mapa de recolhas recentes"
          description="Mostra as últimas 500 recolhas do intervalo."
          className="md:col-span-2"
        >
          {pickupPoints.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Sem localizações neste intervalo.
            </p>
          ) : (
            <div className="overflow-hidden rounded-md border border-gray-200 dark:border-gray-700">
              <MapContainer
                center={[pickupPoints[0].lat, pickupPoints[0].lng]}
                zoom={12}
                style={{ height: 280, zIndex: 0 }}
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {pickupPoints.map((p, i) => (
                  <Marker
                    key={i}
                    position={[p.lat, p.lng]}
                    icon={customPickupIcon}
                  >
                    <Popup>
                      <div className="flex flex-col gap-1">
                        <span className="text-sm font-semibold">{p.name}</span>
                        <span className="font-mono text-xs">
                          Corrida {p.id.slice(-8).toUpperCase()}
                        </span>
                        <CopyIdButton value={p.id} label="ID da corrida" />
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
