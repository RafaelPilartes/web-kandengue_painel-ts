import { useEffect, useState } from "react";
import { rideChargeOnScreen } from "@/helpers/fareReview";
import {
  useParams,
  // useNavigate
} from "react-router-dom";

import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ModalEditUser } from "./components/ModalEdit";
import { DetailPage } from "@/components/ui/detail-page";
import { DataTable, type DataTableColumn } from "@/components/list/DataTable";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { Panel } from "@/components/ui/panel";
import { routsNameMain } from "@/constants/routsName";
import { ClipboardList, Mail, Pencil, Phone, Wallet, XCircle } from "lucide-react";
import { RideDetailsDrawer } from "./components/RideDetailsDrawer";
import { useUsersActions } from "@/viewModels/UserViewModel";
import type { UserInterface } from "@/interfaces/IUser";
import {
  personRidesFilter,
  usePassengerRideTotals,
  useRidesCount,
  useRidesList,
} from "@/viewModels/RideViewModel";
import { ListFooter } from "@/components/ListFooter";
import type { RideInterface } from "@/interfaces/IRide";
import { formatDateTimeFromFirestore } from "@/utils/date";
import { formatKwanza } from "@/utils/number";

export function UserViewPage() {
  const { clientId } = useParams<{ clientId: string }>();
  // const navigate = useNavigate()

  const { fetchUserById } = useUsersActions();

  // Data
  const [rowDataUser, setRowDataUser] = useState<UserInterface | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [missingId, setMissingId] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Header totals: aggregate reads instead of counting loaded rides.
  const totals = usePassengerRideTotals(clientId);
  const canceledCount = useRidesCount(
    clientId ? personRidesFilter("users", clientId, "canceled") : undefined,
    undefined,
    !!clientId,
  );

  const ridesFilters = clientId ? personRidesFilter("users", clientId) : {};
  const rides = useRidesList({ filters: ridesFilters, enabled: !!clientId });
  const ridesCount = useRidesCount(ridesFilters, undefined, !!clientId);

  // Drawer state
  const [selectedRide, setSelectedRide] = useState<RideInterface | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  useEffect(() => {
    if (!clientId) {
      setMissingId(true);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setMissingId(false);
    setLoadError(false);
    setIsLoading(true);
    setRowDataUser(null);

    fetchUserById(clientId)
      .then((dataUser) => {
        if (cancelled) return;
        if (!dataUser) console.error("Passenger not found");
        else setRowDataUser(dataUser);
      })
      .catch((error) => {
        console.error("Failed to load the passenger:", error);
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // `fetchUserById` is recreated on every render; the id is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, reloadKey]);

  const columns: DataTableColumn[] = [
    { key: "pickup", header: "Origem", width: "min-w-[12rem]" },
    { key: "dropoff", header: "Destino", width: "min-w-[12rem]" },
    { key: "fare", header: "Valor", align: "right" },
    { key: "status", header: "Estado" },
  ];

  const openRide = (ride: RideInterface) => {
    setSelectedRide(ride);
    setIsDrawerOpen(true);
  };

  // The edit modal closes itself after saving; reload so the page shows the new data.
  const handleEditOpenChange = (open: boolean) => {
    setIsEditOpen(open);
    if (!open) setReloadKey((k) => k + 1);
  };

  const memberSince = rowDataUser
    ? formatDateTimeFromFirestore(rowDataUser.created_at as any).date
    : undefined;

  return (
    <DetailPage
      title={rowDataUser?.name ?? "Passageiro"}
      backTo={routsNameMain.users.passengers.index}
      backLabel="Passageiros"
      breadcrumbs={[
        { label: "Utilizadores" },
        { label: "Passageiros", to: routsNameMain.users.passengers.index },
        { label: rowDataUser?.name ?? "Passageiro" },
      ]}
      meta={memberSince ? `Membro desde ${memberSince}` : undefined}
      actions={
        rowDataUser ? (
          <Button
            variant="secondary"
            icon={<Pencil size={16} aria-hidden="true" />}
            onClick={() => setIsEditOpen(true)}
          >
            Editar
          </Button>
        ) : undefined
      }
      loading={isLoading}
      loadingLabel="A carregar os dados do passageiro…"
      error={
        loadError ? { onRetry: () => setReloadKey((k) => k + 1) } : undefined
      }
      notFound={!isLoading && (missingId || !rowDataUser)}
      notFoundTitle="Passageiro não encontrado"
    >
      {rowDataUser && (
        <>
          <RideDetailsDrawer
            ride={selectedRide}
            isOpen={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
          />

          {isEditOpen && (
            <ModalEditUser
              modalEditRowIsOpen={isEditOpen}
              setModalEditRowIsOpen={handleEditOpenChange}
              baseInfo={rowDataUser}
            />
          )}

          <Panel>
            <div className="flex flex-wrap items-center gap-4">
              <Avatar
                src={rowDataUser.photo}
                fallback={rowDataUser.name
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")}
                alt={rowDataUser.name}
                size="xl"
              />
              <div className="flex flex-col gap-2 text-sm text-gray-600 dark:text-gray-300">
                <span className="inline-flex items-center gap-2">
                  <Phone size={14} aria-hidden="true" /> {rowDataUser.phone}
                </span>
                <span className="inline-flex items-center gap-2">
                  <Mail size={14} aria-hidden="true" /> {rowDataUser.email}
                </span>
              </div>
            </div>
          </Panel>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <StatCard
              label="Total gasto em corridas"
              icon={<Wallet size={18} />}
              value={totals.data ? formatKwanza(totals.data.spent) : "—"}
              query={{
                isLoading: totals.isLoading,
                isError: totals.isError,
                onRetry: () => void totals.refetch(),
              }}
            />
            <StatCard
              label="Corridas concluídas"
              icon={<ClipboardList size={18} />}
              value={`${totals.data?.n ?? "—"}`}
              query={{
                isLoading: totals.isLoading,
                isError: totals.isError,
                onRetry: () => void totals.refetch(),
              }}
            />
            <StatCard
              label="Corridas canceladas"
              icon={<XCircle size={18} />}
              value={`${canceledCount.data ?? "—"}`}
              query={{
                isLoading: canceledCount.isLoading,
                isError: canceledCount.isError,
                onRetry: () => void canceledCount.refetch(),
              }}
            />
          </div>

          <Panel title="Corridas">
            <DataTable
              columns={columns}
              caption="Corridas do passageiro"
              state={{
                isLoading: rides.isLoading,
                isError: !!rides.error,
                onRetry: () => void rides.refetch(),
                isEmpty: rides.items.length === 0,
              }}
              empty={{ title: "Este passageiro ainda não tem corridas." }}
            >
              {rides.items.map((ride) => (
                <tr
                  key={ride.id}
                  tabIndex={0}
                  className="cursor-pointer transition-colors"
                  onClick={() => openRide(ride)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") openRide(ride);
                  }}
                >
                  <td className="px-3 py-3">{ride.pickup.name ?? "—"}</td>
                  <td className="px-3 py-3">{ride.dropoff.name ?? "—"}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatKwanza(rideChargeOnScreen(ride).total)}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge domain="ride" value={ride.status} />
                  </td>
                </tr>
              ))}
            </DataTable>
            <ListFooter
              count={ridesCount.data}
              searching={false}
              hasMore={!!rides.hasNextPage}
              loadingMore={rides.isFetchingNextPage}
              onLoadMore={() => rides.fetchNextPage()}
            />
          </Panel>
        </>
      )}
    </DetailPage>
  );
}
