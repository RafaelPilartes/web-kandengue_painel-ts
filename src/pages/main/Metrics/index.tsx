// pages/reports/RidesReports.tsx
import { useMemo, useState } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { routsNameMain } from "@/constants/routsName";
import { useRidePickups } from "@/viewModels/RideViewModel";
import { useDailyMetrics } from "@/viewModels/useDailyMetrics";
import { useEntitiesByIds } from "@/hooks/useEntitiesByIds";
import { formatMoney, formatKwanza } from "@/utils/number";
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
import {
  CheckCircleIcon,
  Crown,
  ShieldCheckIcon,
  XCircleIcon,
} from "lucide-react";
import { FaUserGroup } from "react-icons/fa6";
import { CurrencyDollar } from "phosphor-react";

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
  const namePageReportsDetails = "Relatórios de Corridas";

  const itemsBreadcrumbs = [
    { label: "Início", to: routsNameMain.home },
    { label: "Financeiro", to: routsNameMain.finance.reports.index },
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
            label: "Total pago pelos clientes (Kz)",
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
        info: `${r.user.name} • ${r.id}`,
      })),
    [pickupRides],
  );

  return (
    <div className="w-full h-full flex flex-col gap-6">
      <Breadcrumbs items={itemsBreadcrumbs} />

      {/* Header Invisible Clean */}
      <div className="flex flex-col gap-1 mb-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
          Relatórios de Corridas
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Análise profunda de performance e financeiro
        </p>
      </div>

      {/* Filtros Clean - Card Flutuante */}
      <div className="p-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-4">
        <SelectSearchableCustom
          name="status"
          label="Status"
          options={rideStatusOptions}
          onOptionChange={(e) => setStatusFilter(e as string)}
        />
        <SelectSearchableCustom
          name="type"
          label="Tipo"
          options={rideTypeOptions}
          onOptionChange={(e) => setTypeFilter(e as string)}
        />
        <DatePickerCustom
          htmlFor="date-start"
          label="De:"
          selectedValue={fromDay}
          onChange={(e) => setSelectedDateStart(e as string)}
        />
        <DatePickerCustom
          htmlFor="date-end"
          label="Até:"
          selectedValue={toDay}
          onChange={(e) => setSelectedDateEnd(e as string)}
        />
      </div>

      <div className="-mt-3 flex flex-col gap-1 text-xs text-gray-500 dark:text-gray-400">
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
            concluídas e o total pago pelos clientes. Tarifas e repasses são sempre do total.
          </p>
        )}
      </div>

      {/* Principais Métricas - Soft Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard label="Total Corridas" value={dash(metrics.totalRides)} />
        <StatCard
          label="Total pago pelos clientes"
          value={dash(formatKwanza(metrics.totalRevenue))}
          highlight
        />
        <StatCard
          label="Ticket Médio"
          value={dash(formatKwanza(metrics.avgTicket))}
        />
        <StatCard
          label="Distância Média"
          value={dash(`${metrics.avgDistance.toFixed(2)} km`)}
        />
      </div>

      {/* Breakdown & payouts Clean */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Tarifas */}
        <div className="p-6 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-xl bg-green-50 text-green-600 dark:bg-green-900/20">
              <CurrencyDollar className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-lg text-gray-900 dark:text-white">
              Tarifas (Totais)
            </h3>
          </div>
          <ul className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
            <li className="flex justify-between items-center">
              <span>Base</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {dash(formatMoney(metrics.breakdownTotals.base))}
              </span>
            </li>
            <li className="flex justify-between items-center">
              <span>Distância</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {dash(formatMoney(metrics.breakdownTotals.distance))}
              </span>
            </li>
            <li className="flex justify-between items-center">
              <span>Espera</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {dash(formatMoney(metrics.breakdownTotals.wait))}
              </span>
            </li>
            <li className="flex justify-between items-center">
              <span>Seguro</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {dash(formatMoney(metrics.breakdownTotals.insurance))}
              </span>
            </li>
            <li className="flex justify-between items-center pt-2 border-t border-gray-100 dark:border-gray-700">
              <span className="text-red-500 font-medium">Descontos</span>
              <span className="font-bold text-red-500">
                {notReady ? "—" : `- ${formatMoney(metrics.breakdownTotals.discount)}`}
              </span>
            </li>
          </ul>
        </div>

        {/* Repasses */}
        <div className="p-6 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20">
              <FaUserGroup className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-lg text-gray-900 dark:text-white">
              Repasses
            </h3>
          </div>
          <ul className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
            <li className="flex justify-between items-center">
              <span>Motoristas</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {dash(formatMoney(metrics.payoutsTotals.driver))}
              </span>
            </li>
            <li className="flex justify-between items-center">
              <span>Empresa</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {dash(formatMoney(metrics.payoutsTotals.company))}
              </span>
            </li>
            <li className="flex justify-between items-center">
              <span>Fundo Pensão</span>
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {dash(formatMoney(metrics.payoutsTotals.pension))}
              </span>
            </li>
          </ul>
        </div>

        {/* Status */}
        <div className="p-6 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/20">
              <ShieldCheckIcon className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-lg text-gray-900 dark:text-white">
              Status Geral
            </h3>
          </div>
          <ul className="space-y-4">
            <li className="flex items-center justify-between p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-800/30">
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-4 w-4 text-green-600" />
                <span className="text-sm font-medium text-green-800 dark:text-green-300">
                  Concluídas
                </span>
              </div>
              <span className="text-lg font-bold text-green-900 dark:text-green-100">
                {dash(metrics.completed)}
              </span>
            </li>
            <li className="flex items-center justify-between p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800/30">
              <div className="flex items-center gap-2">
                <XCircleIcon className="h-4 w-4 text-red-600" />
                <span className="text-sm font-medium text-red-800 dark:text-red-300">
                  Canceladas
                </span>
              </div>
              <span className="text-lg font-bold text-red-900 dark:text-red-100">
                {dash(metrics.canceled)}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Charts part 1 — drawn from the summaries, so not while they are missing */}
      {!summaries.isError && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* rides By Month Data */}
        <div className="p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm">
          <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-6">
            Corridas por Mês
          </h4>
          <Line
            data={ridesByMonthData}
            options={{
              plugins: { legend: { display: false } },
              scales: { y: { grid: { display: false } } },
            }}
          />
        </div>

        {/* revenue By Month Data */}
        <div className="p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm">
          <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-6">
            Total pago pelos clientes por mês
          </h4>
          <Bar
            data={revenueByMonthData}
            options={{
              plugins: { legend: { display: false } },
              scales: { y: { grid: { display: false } } },
            }}
          />
        </div>
      </div>

      )}

      {/* Charts part 2 */}
      {!summaries.isError && (
      <div className="w-full grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* rides By Status */}
        <div className="col-span-1 p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm">
          <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-6">
            Distribuição por Status
          </h4>
          <Pie
            data={{
              labels: ridesByStatus.labels,
              datasets: [
                {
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
        </div>

        {/* rides By Type */}
        <div className="col-span-2 p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm">
          <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-6">
            Distribuição por Tipo
          </h4>
          <Bar
            data={{
              labels: ridesByType.labels,
              datasets: [
                {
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
            options={{
              plugins: { legend: { display: false } },
              scales: { y: { grid: { display: false } } },
            }}
          />
        </div>
      </div>

      )}

      {/* Top Drivers & Map */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Top Drivers */}
        <div className="p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm col-span-1 md:col-span-1">
          <h4 className="font-bold flex items-center gap-2 mb-6 text-gray-900 dark:text-gray-100">
            <Crown size={18} className="text-yellow-500" /> Top Motoristas
          </h4>
          <p className="-mt-4 mb-4 text-xs text-gray-500 dark:text-gray-400">
            Pelo total pago pelos clientes, só dias já fechados.
          </p>
          {summaries.isError ? (
            <div className="text-sm text-gray-500">
              Não foi possível ler os resumos.
            </div>
          ) : topDrivers.length === 0 ? (
            <div className="text-sm text-gray-500">Sem dados</div>
          ) : (
            <div className="flex flex-col gap-2">
              {topDrivers.map((driver, index) => (
                <div
                  key={driver.driver_id}
                  className="flex justify-between items-center p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors border border-transparent hover:border-gray-100 dark:hover:border-gray-700"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full ${index < 3 ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 text-gray-500"}`}
                    >
                      {index + 1}
                    </span>
                    <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                      {driversById.get(driver.driver_id)?.name ??
                        driver.driver_id}
                    </div>
                  </div>
                  <div className="text-xs font-medium text-gray-500">
                    {formatKwanza(driver.fare_total)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Map */}
        <div className="p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm col-span-1 md:col-span-2">
          <h4 className="font-bold mb-2 text-gray-900 dark:text-gray-100">
            Mapa de Pickups Recentes
          </h4>
          <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">
            Mostra as últimas 500 recolhas do intervalo.
          </p>
          {pickupPoints.length === 0 ? (
            <div className="text-sm text-gray-500">Sem localizações</div>
          ) : (
            <div className="rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700">
              <MapContainer
                center={[pickupPoints[0].lat, pickupPoints[0].lng]}
                zoom={12}
                style={{ height: 280 }}
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {pickupPoints.map((p, i) => (
                  <Marker
                    key={i}
                    position={[p.lat, p.lng]}
                    icon={customPickupIcon}
                  >
                    <Popup>{p.info}</Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* -----------------------------
   Subcomponentes Soft
   ----------------------------- */
function StatCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`p-6 rounded-2xl bg-white dark:bg-gray-800 border shadow-sm transition-all hover:shadow-md ${highlight ? "border-blue-100 dark:border-blue-900/30 ring-1 ring-blue-50 dark:ring-blue-900/20" : "border-gray-100 dark:border-gray-700"}`}
    >
      <div
        className={`text-xs font-semibold uppercase tracking-wide mb-2 ${highlight ? "text-blue-600 dark:text-blue-400" : "text-gray-500 dark:text-gray-400"}`}
      >
        {label}
      </div>
      <div className="text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
        {value}
      </div>
    </div>
  );
}
