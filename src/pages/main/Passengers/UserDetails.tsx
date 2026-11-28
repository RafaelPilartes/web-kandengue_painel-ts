import { useEffect, useState } from 'react'
import { rideChargeOnScreen } from '@/helpers/fareReview'
import {
  useParams
  // useNavigate
} from 'react-router-dom'
import { Spinner} from 'phosphor-react'

// Components do teu projeto (ajusta imports conforme necessário)
import { Avatar } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ClipboardList, Mail, Phone, Wallet, XCircle } from 'lucide-react'
import { RideDetailsDrawer } from './components/RideDetailsDrawer'
import { useUsersActions } from '@/viewModels/UserViewModel'
import type { UserInterface } from '@/interfaces/IUser'
import {
  personRidesFilter,
  usePassengerRideTotals,
  useRidesCount,
  useRidesList
} from '@/viewModels/RideViewModel'
import { ListFooter } from '@/components/ListFooter'
import type { RideInterface } from '@/interfaces/IRide'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { formatMoney, formatKwanza } from '@/utils/number'
import { Card } from '@/components/ui/card'
import { getRideStatusLabel } from '@/utils/gettersLabels'

export function UserViewPage() {
  const { clientId } = useParams<{ clientId: string }>()
  // const navigate = useNavigate()

  const { fetchUserById } = useUsersActions()

  // Data
  const [rowDataUser, setRowDataUser] = useState<UserInterface | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [missingId, setMissingId] = useState(false)

  // Header totals: aggregate reads instead of counting loaded rides.
  const totals = usePassengerRideTotals(clientId)
  const canceledCount = useRidesCount(
    clientId ? personRidesFilter('users', clientId, 'canceled') : undefined,
    undefined,
    !!clientId
  )

  const ridesFilters = clientId ? personRidesFilter('users', clientId) : {}
  const rides = useRidesList({ filters: ridesFilters, enabled: !!clientId })
  const ridesCount = useRidesCount(ridesFilters, undefined, !!clientId)

  // Drawer state
  const [selectedRide, setSelectedRide] = useState<RideInterface | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  useEffect(() => {
    if (!clientId) {
      setMissingId(true)
      setIsLoading(false)
      return
    }

    let cancelled = false
    setMissingId(false)
    setIsLoading(true)
    setRowDataUser(null)

    fetchUserById(clientId)
      .then(dataUser => {
        if (cancelled) return
        if (!dataUser) console.error('Erro ao buscar passageiro')
        else setRowDataUser(dataUser)
      })
      .catch(error => console.error('Erro ao buscar dados:', error))
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
    // `fetchUserById` is recreated on every render; the id is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId])

  if (isLoading) {
    return (
      <div className="w-full min-h-[60vh] flex flex-row items-center justify-center gap-4">
        <span className="text-2xl text-gray-700 dark:text-gray-200">
          Carregando dados do passageiro
        </span>
        <Spinner size={36} className="animate-spin text-primary-500" />
      </div>
    )
  }

  if (missingId || !rowDataUser) {
    return (
      <div className="p-8 text-center text-sm text-gray-600 dark:text-gray-300">
        {missingId
          ? 'Não foi fornecido o id do passageiro.'
          : 'Passageiro não encontrado.'}
      </div>
    )
  }

  return (
    <div className="w-full flex flex-col gap-6">
      
      <RideDetailsDrawer 
        ride={selectedRide} 
        isOpen={isDrawerOpen} 
        onClose={() => setIsDrawerOpen(false)} 
      />

      {/* Header */}
      <div className="w-full flex items-center gap-4 border-b border-gray-400 dark:border-gray-600 pb-4 max-w-s-640:flex-col">
        {/* Top */}
        <div className="w-full flex items-center justify-between gap-6 max-w-s-520:flex-col max-w-s-520:gap-4">
          {/* Avatar */}
          <div className="">
            <Avatar
              src={rowDataUser.photo}
              fallback={rowDataUser.name
                .split(' ')
                .map(n => n[0])
                .slice(0, 2)
                .join('')}
              alt="User"
              size="xl"
            />
          </div>

          {/* Content */}
          <div className="w-full flex flex-col max-w-s-520:items-center">
            {/* Name */}
            <div className="w-full flex flex-row items-center gap-4 mb-4 max-w-s-640:gap-2 max-w-s-640:flex-col max-w-s-640:items-start max-w-s-640:mb-4 max-w-s-520:items-center">
              <h2 className="text-2xl font-bold text-gray-800 dark:text-white">
                {rowDataUser.name}
              </h2>
            </div>

            {/* Contact */}
            <div className="w-full text-xs flex flex-row flex-wrap gap-2 max-w-s-520:justify-center text-gray-600 dark:text-gray-300">
              <div className="flex flex-row justify-start items-center gap-1">
                <Phone size={14} /> {rowDataUser.phone}
              </div>
              <span className="hidden text-sm xs:inline">|</span>
              <div className="flex flex-row justify-start items-center gap-1">
                <Mail size={14} /> {rowDataUser.email}
              </div>
            </div>
          </div>
        </div>

        {/* Member */}
        <div
          className={`w-44 flex flex-col justify-center items-center py-2 px-3 text-xs font-normal rounded-full bg-red-200 text-red-600`}
        >
          Membro desde:
          <span className="font-semibold">
            {formatDateTimeFromFirestore(rowDataUser.created_at as any).date}
          </span>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card
          title="Total gasto com corridas"
          icon={<Wallet />}
          value={totals.data ? formatKwanza(totals.data.spent) : '…'}
        />
        <Card
          title="Corridas Concluídas"
          icon={<ClipboardList />}
          value={`${totals.data?.n ?? '…'}`}
        />
        <Card
          title="Corridas Canceladas"
          icon={<XCircle className="text-red-500" />}
          value={`${canceledCount.data ?? '…'}`}
        />
      </div>

      {/* Main content: responsive grid */}
      <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left/center: main tabs (span 2 on lg) */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="w-full bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-lg p-4">
            <Tabs defaultValue="rides">
              <TabsList>
                <TabsTrigger value="rides">Corridas</TabsTrigger>
              </TabsList>

              {/* Corridas */}
              <TabsContent value="rides">
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-md  dark:border-gray-700">
                  <h4 className="text-sm font-semibold">Lista de Corridas</h4>
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-xs text-gray-500 dark:text-gray-400">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Passageiro</th>
                          <th className="px-3 py-2">Origem</th>
                          <th className="px-3 py-2">Destino</th>
                          <th className="px-3 py-2">Valor</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rides.items.length ? (
                          rides.items.map((ride, idx) => (
                          <tr
                            key={ride.id}
                            className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors"
                            onClick={() => {
                              setSelectedRide(ride)
                              setIsDrawerOpen(true)
                            }}
                          >
                            <td className="px-3 py-2 text-gray-700 dark:text-gray-200">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2">{ride.user.name}</td>
                            <td className="px-3 py-2">
                              {ride.pickup.name ?? '-'}
                            </td>
                            <td className="px-3 py-2">
                              {ride.dropoff.name ?? '-'}
                            </td>
                            <td className="px-3 py-2">
                              {formatMoney(rideChargeOnScreen(ride).total)}
                            </td>
                            <td className="px-3 py-2">
                              {getRideStatusLabel(ride.status)}
                            </td>
                          </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="text-center py-6">
                              Nenhuma corrida encontrada.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <ListFooter
                    count={ridesCount.data}
                    searching={false}
                    hasMore={!!rides.hasNextPage}
                    loadingMore={rides.isFetchingNextPage}
                    onLoadMore={() => rides.fetchNextPage()}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  )
}
