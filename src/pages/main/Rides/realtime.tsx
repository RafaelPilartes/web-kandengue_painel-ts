// pages/rides/RidesPage.tsx
import { useMemo, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMapEvents
} from 'react-leaflet'
import { Package } from 'lucide-react'
import { RideListSidebar } from './components/RideListSidebar'
import { RideDetailsPanel } from './components/RideDetailsPanel'
import {
  useRidesList,
  useRidesCount,
  useRideIdSearch
} from '@/viewModels/RideViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import type { PickedEntity } from '@/components/selects/EntitySearchSelect'
import { ridePersonFilter } from '@/utils/personFilter'
import {
  useDriversOnlineRealtime,
  useOnlineDriverCount
} from '@/viewModels/DriverViewModel'
import { useRideMapRoutes } from '@/hook/useRideMapRoutes'
import type { RideInterface } from '@/interfaces/IRide'

import {
  customCarIcon,
  customDropoffIcon,
  customPickupIcon
} from '@/data/customPickupIcon'

import type { GeoLocationType } from '@/types/geoLocation'
import { MapController } from './components/MapController'

export function RealtimePage() {
  // Filtros
  const search = useSearchTerm()
  const [statusFilter, setStatusFilter] = useState<Partial<RideInterface>>()
  const [person, setPerson] = useState<PickedEntity | null>(null)
  // The list and the count follow the same filters: status plus person.
  const filters = useMemo(
    () => ({ ...statusFilter, ...ridePersonFilter<RideInterface>(person) }),
    [statusFilter, person]
  )

  // The sidebar list is a cursor-paginated read (plus a count), not a listener:
  // only the selected ride is live, through `useRideMapRoutes`. So nothing here
  // needed bounding. Search is by exact ride id; the person filter is the
  // EntitySearchSelect in the sidebar.
  const list = useRidesList({ filters, enabled: !search.active })
  const { data: totalCount } = useRidesCount(filters)
  const found = useRideIdSearch(search.active ? search.debounced : '')
  const rides = search.active ? (found.data ?? []) : list.items
  const isLoadingRides = search.active ? found.isLoading : list.isLoading

  const [selectedRide, setSelectedRide] = useState<RideInterface | null>(null)

  // Hook de rotas dinâmicas por status
  const { polylines, driverPosition, liveStatus, liveRide } =
    useRideMapRoutes(selectedRide)

  // Drivers online (fleet view)
  const { drivers: onlineDrivers } = useDriversOnlineRealtime()
  const { data: onlineCount } = useOnlineDriverCount()

  const [mapCenter, setMapCenter] = useState<{
    latitude: number
    longitude: number
  } | null>(null)
  const [mapBounds, setMapBounds] = useState<{
    pickup: GeoLocationType
    dropoff: GeoLocationType
  } | null>(null)

  const handleSelectRide = (ride: RideInterface) => {
    setSelectedRide(ride)

    // Centralizar no ponto médio entre pickup e dropoff
    const centerLat = (ride.pickup.latitude + ride.dropoff.latitude) / 2
    const centerLng = (ride.pickup.longitude + ride.dropoff.longitude) / 2

    setMapCenter({
      latitude: centerLat,
      longitude: centerLng
    })

    setMapBounds({
      pickup: ride.pickup,
      dropoff: ride.dropoff
    })
  }

  // Componente para interações do mapa
  const MapEvents = () => {
    useMapEvents({
      zoomend: () => {},
      moveend: () => {}
    })
    return null
  }

  const handleResetView = () => {
    setSelectedRide(null)
    setMapCenter(null)
    setMapBounds(null)
  }

  // Handle Select
  const handleRideStatusChange = (valueSelected: string) => {
    if (valueSelected === '') {
      setStatusFilter(prev => ({ ...prev, status: undefined }))
    } else {
      setStatusFilter(prev => ({
        ...prev,
        status: valueSelected as RideInterface['status']
      }))
    }
  }

  // Popup text baseado no status real-time
  const getDriverPopupText = () => {
    switch (liveStatus) {
      case 'driver_on_the_way':
        return `A caminho de: ${liveRide?.pickup?.name || '---'}`
      case 'arrived_pickup':
        return `Chegou ao local de recolha`
      case 'picked_up':
        return `Em viagem para: ${liveRide?.dropoff?.name || '---'}`
      case 'arrived_dropoff':
        return `Chegou ao destino`
      default:
        return 'Motorista'
    }
  }

  return (
    <div className="flex h-[calc(100vh-theme(spacing.16))] w-full relative overflow-hidden bg-gray-50 dark:bg-gray-900">
      {/* Sidebar Lista de Corridas */}
      <RideListSidebar
        rides={rides || []}
        selectedRideId={selectedRide?.id}
        isLoading={isLoadingRides}
        onSelectRide={handleSelectRide}
        termForSearch={search.debounced}
        setTermForSearch={search.setTerm}
        onFilterStatusChange={handleRideStatusChange}
        person={person}
        onPersonChange={setPerson}
        totalCount={totalCount}
        searching={search.active}
        hasMore={!!list.hasNextPage}
        loadingMore={list.isFetchingNextPage}
        onLoadMore={() => list.fetchNextPage()}
      />

      {/* Mapa */}
      <div className="flex-1 relative h-full">
        <MapContainer
          center={
            mapCenter
              ? [mapCenter.latitude, mapCenter.longitude]
              : [-8.838333, 13.234444]
          }
          zoom={13}
          style={{ height: '100%', width: '100%', zIndex: 0 }}
          scrollWheelZoom={true}
          zoomControl={false}
        >
          {/*
            OpenStreetMap, como nas outras três páginas com mapa.

            Estava a usar as telhas `basemaps.cartocdn.com` da CARTO, que
            passaram a exigir chave: sem ela a CARTO serve a telha na mesma,
            carimbada com "API KEY REQUIRED" por cima do mapa inteiro.

            O estilo `voyager` da CARTO era mais bonito, mas obrigava a uma
            chave e a uma conta a mais para manter. Esta é a mesma fonte que
            o resto do painel já usa.
          */}
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />

          {/* Controlador da centralização */}
          <MapController
            center={mapCenter || undefined}
            bounds={mapBounds || undefined}
            zoom={mapCenter ? 14 : 13}
          />

          {/* Eventos do mapa */}
          <MapEvents />

          {/* Frota de Motoristas Online (quando nenhuma corrida está selecionada) */}
          {!selectedRide &&
            onlineDrivers.map(
              driver =>
                driver.current_location && (
                  <Marker
                    key={driver.id}
                    position={[
                      driver.current_location.latitude,
                      driver.current_location.longitude
                    ]}
                    icon={customCarIcon}
                  >
                    <Popup>
                      <div className="flex flex-col">
                        <p className="font-bold text-sm">{driver.name}</p>
                        <p className="text-xs text-gray-500">{driver.phone}</p>
                        <p className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full w-fit">
                          Disponível
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                )
            )}

          {selectedRide && (
            <>
              {/* Pickup Marker */}
              <Marker
                position={[
                  selectedRide.pickup.latitude,
                  selectedRide.pickup.longitude
                ]}
                icon={customPickupIcon}
              >
                <Popup>Local de recolha: {selectedRide.pickup.name}</Popup>
              </Marker>

              {/* Dropoff Marker */}
              <Marker
                position={[
                  selectedRide.dropoff.latitude,
                  selectedRide.dropoff.longitude
                ]}
                icon={customDropoffIcon}
              >
                <Popup>Local de entrega: {selectedRide.dropoff.name}</Popup>
              </Marker>

              {/* Dynamic Polylines from hook */}
              {polylines.map(p => (
                <Polyline
                  key={p.id}
                  positions={p.coords.map(c => [c.latitude, c.longitude])}
                  color={p.color}
                  weight={p.weight}
                  dashArray={p.dashArray}
                  opacity={p.opacity ?? 1}
                />
              ))}

              {/* Driver Marker (Tempo Real) */}
              {driverPosition && (
                <Marker
                  position={[
                    driverPosition.latitude,
                    driverPosition.longitude
                  ]}
                  icon={customCarIcon}
                >
                  <Popup>
                    <div className="flex flex-col gap-1">
                      <p className="font-bold text-sm">
                        Motorista: {liveRide?.driver?.name || '---'}
                      </p>
                      <p className="text-xs text-blue-600 font-medium">
                        {getDriverPopupText()}
                      </p>
                    </div>
                  </Popup>
                </Marker>
              )}
            </>
          )}
        </MapContainer>

        {/* Fleet cap caption: the live listener is capped */}
        {!selectedRide &&
          onlineCount !== undefined &&
          onlineCount > onlineDrivers.length && (
            <p className="absolute top-3 right-3 z-[400] rounded-lg bg-white/90 dark:bg-gray-900/90 px-3 py-1.5 text-xs text-gray-600 dark:text-gray-300 shadow border border-gray-200 dark:border-gray-700">
              A mostrar {onlineDrivers.length} de {onlineCount} motoristas
              online.
            </p>
          )}

        {/* Overlay de Detalhes */}
        {selectedRide && (
          <RideDetailsPanel
            ride={liveRide ?? selectedRide}
            onClose={handleResetView}
            onFocusMap={() => handleSelectRide(selectedRide)}
          />
        )}

        {/* Empty State Overlay */}
        {!selectedRide && onlineDrivers.length === 0 && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-[400] bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700 text-center max-w-sm">
            <div className="mb-4 flex justify-center">
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                <Package size={32} className="text-blue-500" />
              </div>
            </div>
            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">
              Nenhuma corrida selecionada
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
              Selecione uma corrida na lista lateral para ver os detalhes e
              monitorar em tempo real.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

