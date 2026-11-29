// pages/home/Home.tsx
import { Users, Truck, CarFront, CreditCard } from "lucide-react";
import { Bar, Line } from "react-chartjs-2";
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

import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { useMemo } from "react";
import {
  luandaDayOf,
  addDays,
} from "@rafaelpilartes/kandengue-shared/functions";
import { useActiveUserCount } from "@/viewModels/UserViewModel";
import { useActiveDriverCount } from "@/viewModels/DriverViewModel";
import {
  useActiveRides,
  useActiveRidesCount,
  useCompletedRidesSummary,
} from "@/viewModels/RideViewModel";
import { useDailyMetrics } from "@/viewModels/useDailyMetrics";
import { useEntitiesByIds } from "@/hooks/useEntitiesByIds";
import {
  byMonth,
  latestComputedAt,
  summaryGapWarning,
  summaryGaps,
  updatedAtLabel,
  sumMap,
  topDrivers as rankTopDrivers,
} from "@/utils/dailyMetrics";
import { monthSeries, rideTypeChartData } from "@/utils/dailyCharts";
import { getRideStatusLabel } from "@/utils/gettersLabels";
import { Spinner } from "phosphor-react";
import { formatAmount, formatKwanza } from "@/utils/number";
import { useAccess } from "@/hooks/useAccess";
import { useAdminStore } from "@/stores/userStore";
import { Panel } from "@/components/ui/panel";
import { SummaryStatus } from "@/components/ui/summary-state";
import { StatCard } from "@/components/ui/stat-card";
import { PageHeader } from "@/components/ui/page-header";
import { useChartOptions } from "@/hook/useChartTheme";
import { greeting } from "./Home/greeting";
import { messageOfTheDay } from "./Home/messages";
import { MyWorkPanel } from "./Home/MyWorkPanel";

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

const customIcon = new L.Icon({
  iconUrl: "/illustration/moto-marker.png",
  iconSize: [22, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

/**
 * The home page: who you are and what you have open, and then — for whoever
 * may see them — the operation's numbers.
 *
 * ⚠️ `/` stopped requiring `view_dashboard` on 2026-10-31. The page is now
 * worth opening without it: an admin with no operational permission still has
 * their own tasks and deadlines here, and being bounced to another screen told
 * them nothing. The NUMBERS still need the permission, and that check moved to
 * where they are drawn.
 */
export function Home() {
  const { can } = useAccess();
  const admin = useAdminStore((s) => s.currentAdminData);

  return (
    <div className="w-full h-full flex flex-col gap-6 overflow-x-hidden">
      <PageHeader
        title={greeting(admin?.name, admin?.gender, new Date())}
        description={messageOfTheDay(admin?.id)}
      />

      <MyWorkPanel />

      {can("view_dashboard") && <OperationOverview />}
    </div>
  );
}

const YEAR_DAYS = 364;
const TOP_DRIVERS_DAYS = 29;
const SUMMARY_STALE_MS = 10 * 60_000;

/** The slice of a query the KPI components need. */
function queryState(q: {
  isLoading: boolean;
  isError: boolean;
  refetch: () => unknown;
}) {
  return {
    isLoading: q.isLoading,
    isError: q.isError,
    onRetry: () => void q.refetch(),
  };
}

export function OperationOverview() {
  const users = useActiveUserCount();
  const drivers = useActiveDriverCount();
  const completedQuery = useCompletedRidesSummary();
  const completed = completedQuery.data;
  const { data: activeCount } = useActiveRidesCount();
  const { data: activeRides = [], isLoading: isLoadingActive } =
    useActiveRides();

  // The calendar is Luanda's; the day is fixed for the life of the page so the
  // query keys do not change at midnight under an open tab.
  const today = useMemo(() => luandaDayOf(new Date()), []);
  const yearFrom = addDays(today, -YEAR_DAYS);
  const summaries = useDailyMetrics(yearFrom, today, {
    staleTime: SUMMARY_STALE_MS,
  });
  const { docs, isLoading: isLoadingSummaries } = summaries;

  const ridesByMonth = monthSeries(
    byMonth(docs, "rides_completed"),
    yearFrom,
    today,
  );
  const revenueByMonth = monthSeries(
    byMonth(docs, "company_earnings"),
    yearFrom,
    today,
  );
  const ridesByType = rideTypeChartData(
    sumMap(docs, "rides_completed_by_type"),
  );
  const computedAt = latestComputedAt(docs);

  const last30From = addDays(today, -TOP_DRIVERS_DAYS);
  const topDrivers = rankTopDrivers(
    docs.filter((d) => d.day >= last30From),
    5,
  );
  const { byId: driversById, isLoading: isLoadingTopNames } = useEntitiesByIds(
    "drivers",
    topDrivers.map((t) => t.driver_id),
  );

  // Locations of the drivers on the rides under way
  const driverLocations: [number, number][] = activeRides
    .map((r) => r.driver?.current_location)
    .filter((loc): loc is NonNullable<typeof loc> => !!loc)
    .map((loc) => [loc.latitude, loc.longitude]);

  const defaultCenter: [number, number] = [-8.839988, 13.289437]; // Luanda, Angola

  const chartKz = useChartOptions("kz");
  const chartRides = useChartOptions("rides");
  const count = (n: number | undefined) =>
    n === undefined ? "—" : formatAmount(n, { decimals: 0 });

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Corridas concluídas"
          value={count(completed?.n)}
          hint="Total desde o início"
          icon={<CarFront size={20} />}
          tone="brand"
          query={queryState(completedQuery)}
        />
        <StatCard
          label="Receita da empresa"
          value={completed ? formatKwanza(completed.revenue) : "—"}
          hint="Parte da empresa nas corridas concluídas"
          icon={<CreditCard size={20} />}
          query={queryState(completedQuery)}
        />
        <StatCard
          label="Passageiros"
          value={count(users.data)}
          icon={<Users size={20} />}
          query={queryState(users)}
        />
        <StatCard
          label="Motoristas"
          value={count(drivers.data)}
          icon={<Truck size={20} />}
          query={queryState(drivers)}
        />
      </div>

      <Panel title="Top motoristas" description="Últimos 30 dias, só dias já fechados.">
        {summaries.isError ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
            Não foi possível ler os resumos diários.
          </p>
        ) : isLoadingSummaries || isLoadingTopNames ? (
          <div className="flex justify-center py-8">
            <Spinner size={28} className="text-primary-200 animate-spin" />
          </div>
        ) : topDrivers.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
            Sem dados nos dias fechados deste período.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {topDrivers.map((driver, i) => (
              <li
                key={driver.driver_id}
                className="flex items-center justify-between gap-3 rounded-md border border-gray-200 px-4 py-3 dark:border-gray-700"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                    {i + 1}
                  </span>
                  <span className="truncate font-medium text-dark dark:text-light">
                    {driversById.get(driver.driver_id)?.name ??
                      "Motorista sem nome"}
                  </span>
                </div>
                <span className="shrink-0 text-sm text-gray-600 dark:text-gray-300">
                  {driver.completed} corridas ·{" "}
                  {formatKwanza(driver.fare_total)} pagos
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* Gráficos */}
      <div className="flex flex-col gap-3">
        <SummaryStatus
          {...queryState(summaries)}
          updated={
            computedAt
              ? updatedAtLabel(computedAt)
              : "Resumos ainda por calcular."
          }
          gapWarning={summaryGapWarning(summaryGaps(docs, yearFrom, today))}
        />
        {!summaries.isError && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Panel title="Corridas por mês" description="Corridas concluídas, últimos 12 meses.">
              <Line
                options={chartRides as ChartOptions<"line">}
                data={{
                  labels: ridesByMonth.labels,
                  datasets: [
                    {
                      label: "Corridas",
                      data: ridesByMonth.values,
                      borderColor: "#3B82F6",
                      backgroundColor: "rgba(59, 130, 246, 0.3)",
                      tension: 0.4,
                    },
                  ],
                }}
              />
            </Panel>
            <Panel title="Receita da empresa por mês" description="Em kwanzas (Kz), últimos 12 meses.">
              <Bar
                options={chartKz as ChartOptions<"bar">}
                data={{
                  labels: revenueByMonth.labels,
                  datasets: [
                    {
                      label: "Receita da empresa",
                      data: revenueByMonth.values,
                      backgroundColor: "#10B981",
                    },
                  ],
                }}
              />
            </Panel>
          </div>
        )}
      </div>

      {/* Mapa dos motoristas */}
      <Panel title="Localização dos motoristas" description="Posição dos motoristas nas corridas em curso.">
        <MapContainer
          center={
            driverLocations.length > 0 ? driverLocations[0] : defaultCenter
          }
          zoom={13}
          style={{ height: "500px", width: "100%", zIndex: 0 }}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          {driverLocations.map((point, index) => (
            <Marker key={index} position={point} icon={customIcon}>
              <Popup>Motorista {index + 1}</Popup>
            </Marker>
          ))}
        </MapContainer>
      </Panel>

      {/* Corridas em curso */}
      <Panel
        title={
          activeCount !== undefined
            ? `Corridas em curso (${activeCount})`
            : "Corridas em curso"
        }
      >
        {isLoadingActive ? (
          <div className="flex justify-center py-8">
            <Spinner size={28} className="text-primary-200 animate-spin" />
          </div>
        ) : activeRides.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Nenhuma corrida em curso neste momento.
            </p>
          </div>
        ) : (
          <>
            {activeCount !== undefined && activeCount > activeRides.length && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                A mostrar {activeRides.length} de {activeCount} corridas.
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {activeRides.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-gray-200 px-4 py-3 dark:border-gray-700"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-dark dark:text-light">
                      Passageiro: {r.user.name}
                    </p>
                    <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                      Motorista: {r.driver?.name || "Sem motorista"}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                    {getRideStatusLabel(r.status)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      {/* Distribuição de tipos de corrida */}
      {!summaries.isError && (
        <Panel title="Corridas por tipo de serviço" description="Corridas concluídas, últimos 12 meses.">
          <Bar data={ridesByType} options={chartRides as ChartOptions<"bar">} />
        </Panel>
      )}
    </div>
  );
}
