import type { OptionType } from '../types/option'
import type { WalletTopupStatus } from '../types/enum'
import { RIDE_TYPES, VEHICLE_TYPES } from '@rafaelpilartes/kandengue-shared/enums'
import { RIDE_TYPE_LABELS, VEHICLE_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'

export const genderOptions: OptionType[] = [
  { value: 'male', label: 'Masculino' },
  { value: 'female', label: 'Feminino' },
  { value: 'other', label: 'Outro' }
]
export const statusOptions: OptionType[] = [
  { value: 'inactive', label: 'Inactivo' },
  { value: 'active', label: 'Activo' },
  { value: 'pending', label: 'Pendente' }
]

export const requestStatusOptions: OptionType[] = [
  { value: 'pending', label: 'Pendente' },
  { value: 'approved', label: 'Aprovado' },
  { value: 'rejected', label: 'Rejeitado' }
]

export const walletTopupStatusOptions = [
  { value: 'pending', label: 'Pendente' },
  { value: 'processing', label: 'Em processamento' },
  { value: 'approved', label: 'Aprovado' },
  { value: 'rejected', label: 'Rejeitado' },
  { value: 'success', label: 'Sucesso' },
  { value: 'failed', label: 'Falhou' },
  { value: 'cancelled', label: 'Cancelado' },
  { value: 'timeout', label: 'Sem resposta' },
  { value: 'reversed', label: 'Estornado' }
] satisfies { value: WalletTopupStatus; label: string }[]

export const TransactionTypeOptions: OptionType[] = [
  { value: 'credit', label: 'Crédito' },
  { value: 'debit', label: 'Débito' },
  { value: 'refund', label: 'Devolução' }
]

export const walletTopupMethodOptions: OptionType[] = [
  { value: 'unitel_money', label: 'Unitel Money' },
  { value: 'bank_transfer', label: 'Transferência Bancária' },
  { value: 'automated', label: 'Automático' },
  { value: 'cash', label: 'Dinheiro' }
]

export const paymentMethodOptions: OptionType[] = [
  { value: 'cash', label: 'Dinheiro' },
  { value: 'wallet', label: 'Carteira' },
  { value: 'credit_card', label: 'Cartão de Crédito' },
  { value: 'multicaixa', label: 'Multicaixa' }
]

export const userStatusOptions: OptionType[] = [
  { value: 'inactive', label: 'Inactivo' },
  { value: 'active', label: 'Activo' },
  { value: 'pending', label: 'Pendente' },
  { value: 'banned', label: 'Banido' }
]
export const applicationStatusOptions: OptionType[] = [
  { value: 'rejected', label: 'Rejeitado' },
  { value: 'approved', label: 'Aprovado' },
  { value: 'pending', label: 'Pendente' }
]
export const booleanOptions: OptionType[] = [
  { value: 'true', label: 'Sim' },
  { value: 'false', label: 'Não' }
]

export const notificationTypeOptions: OptionType[] = [
  { value: 'ride', label: 'Corrida' },
  { value: 'wallet', label: 'Carteira' },
  { value: 'document', label: 'Documento' },
  { value: 'system', label: 'Sistema' }
]

export const notificationCategoryOptions: OptionType[] = [
  { value: 'driver', label: 'Motorista' },
  { value: 'passenger', label: 'Passageiro' },
  { value: 'admin', label: 'Administrador' },
  { value: 'all', label: 'Todos' }
]

export const documentTypeOptions: OptionType[] = [
  { value: 'driver_license', label: 'Carta de condução' },
  { value: 'id_front', label: 'BI frente' },
  { value: 'id_back', label: 'BI verso' },
  { value: 'vehicle_ownership', label: 'Título de propriedade' },
  { value: 'vehicle_booklet', label: 'Livrete' },
  /*
   * Insurance entered the lib's `DocumentType` in 2.12.0 and is a Moto Táxi
   * requirement. Without this line the screen showed a raw `insurance` in the
   * type column, in the decision sheet's title and in the toast — found by the
   * independent review of phase 4.
   */
  { value: 'insurance', label: 'Seguro' },
  { value: 'other', label: 'Outro' }
]

export const documentStatusOptions: OptionType[] = [
  { value: 'pending', label: 'Pendente' },
  { value: 'approved', label: 'Aprovado' },
  { value: 'rejected', label: 'Rejeitado' }
]

// Tipo de veículo e tipo de corrida vêm da lib: valores e etiquetas.
export const vehicleTypeOptions: OptionType[] = VEHICLE_TYPES.map(value => ({
  value,
  label: VEHICLE_TYPE_LABELS[value]
}))

export const vehicleStatusOptions: OptionType[] = [
  { value: 'under_analysis', label: 'Em análise' },
  { value: 'validated', label: 'Validado' },
  { value: 'rejected', label: 'Rejeitado' }
]

export const isOnlineOptions: OptionType[] = [
  { value: 'true', label: 'Disponível' },
  { value: 'false', label: 'Indisponível' }
]

export const numberOptions: OptionType[] = [
  { value: '1', label: '1º' },
  { value: '2', label: '2º' },
  { value: '3', label: '3º' },
  { value: '4', label: '4º' },
  { value: '5', label: '5º' },
  { value: '6', label: '6º' },
  { value: '7', label: '7º' },
  { value: '8', label: '8º' },
  { value: '9', label: '9º' },
  { value: '10', label: '10º' }
]
export const yearOptions: OptionType[] = [
  { value: '2024', label: '2024' },
  { value: '2025', label: '2025' },
  { value: '2026', label: '2026' }
]
// Definir opções de meses
export const monthOptions = [
  { value: '1', label: 'Janeiro' },
  { value: '2', label: 'Fevereiro' },
  { value: '3', label: 'Março' },
  { value: '4', label: 'Abril' },
  { value: '5', label: 'Maio' },
  { value: '6', label: 'Junho' },
  { value: '7', label: 'Julho' },
  { value: '8', label: 'Agosto' },
  { value: '9', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' }
]

export const weekdayOptions: OptionType[] = [
  { value: 'monday', label: 'Segunda-feira' },
  { value: 'tuesday', label: 'Terça-feira' },
  { value: 'wednesday', label: 'Quarta-feira' },
  { value: 'thursday', label: 'Quinta-feira' },
  { value: 'friday', label: 'Sexta-feira' },
  { value: 'saturday', label: 'Sábado' },
  { value: 'sunday', label: 'Domingo' }
]

export const rideStatusOptions: OptionType[] = [
  { value: 'idle', label: 'A procurar motorista' },
  { value: 'pending', label: 'Pendente' },
  { value: 'driver_on_the_way', label: 'Motorista a caminho' },
  { value: 'arrived_pickup', label: 'Chegou ao local de recolha' },
  { value: 'picked_up', label: 'Passageiro a bordo' },
  { value: 'arrived_dropoff', label: 'Chegou ao destino' },
  { value: 'completed', label: 'Concluída' },
  { value: 'canceled', label: 'Cancelada' }
]
export const rideTypeOptions: OptionType[] = RIDE_TYPES.map(value => ({
  value,
  label: RIDE_TYPE_LABELS[value]
}))

export const ApplicationStatusOptions: OptionType[] = [
  { value: 'pending', label: 'Pendente' },
  { value: 'approved', label: 'Aprovado' },
  { value: 'rejected', label: 'Rejeitado' }
]
