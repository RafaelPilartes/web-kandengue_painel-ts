import type { BadgeTone } from '@/components/ui/badge'
import {
  ApplicationStatusOptions,
  documentStatusOptions,
  isOnlineOptions,
  notificationCategoryOptions,
  notificationTypeOptions,
  rideStatusOptions,
  TransactionTypeOptions,
  userStatusOptions,
  vehicleStatusOptions,
  walletTopupStatusOptions
} from '@/data/selectOption'
import type { OptionType } from '@/types/option'
import type {
  ApplicationStatus,
  DocumentStatus,
  LogActionType,
  MissionType,
  NotificationCategory,
  NotificationType,
  RideStatusType,
  TransactionType,
  UserStatus,
  VehicleStatusEnumType,
  WalletStatusEnumType,
  WalletTopupStatus
} from '@/types/enum'
import type {
  EarningStatus,
  PromotionType,
  PromotionUsageStatus,
  ReferralRewardType,
  WithdrawalStatus
} from '@rafaelpilartes/kandengue-shared/types'
import {
  AD_STATUS_LABELS,
  AD_TYPE_LABELS
} from '@rafaelpilartes/kandengue-shared/constants'
import type { AdStatus, AdType } from '@rafaelpilartes/kandengue-shared/types'
import type { AuditModule, AuditSeverity } from '@/interfaces/IAuditLog'

export type StatusDomain =
  | 'ride'
  | 'account'
  | 'online'
  | 'wallet'
  | 'walletTopup'
  | 'transactionType'
  | 'document'
  | 'vehicle'
  | 'application'
  | 'applicationType'
  | 'promotion'
  | 'promotionType'
  | 'promotionUsage'
  | 'withdrawal'
  | 'referralEarning'
  | 'rewardType'
  | 'auditAction'
  | 'auditModule'
  | 'auditSeverity'
  | 'notificationType'
  | 'notificationCategory'
  | 'missionCycle'
  | 'department'
  | 'adStatus'
  | 'adType'

export type StatusEntry = { label: string; tone: BadgeTone }
export type StatusMap = Record<string, StatusEntry>

/**
 * Labels that already live in `data/selectOption.ts` (they also feed the
 * filters and the `get…Label` getters) are read from there, so each label has
 * one home. Only the tone is decided here. `tones` is typed by the caller with
 * the lib enum, so a new enum value fails `tsc` until it gets a tone.
 */
function fromOptions(
  options: OptionType[],
  tones: Record<string, BadgeTone>
): StatusMap {
  const map: StatusMap = {}
  for (const [value, tone] of Object.entries(tones)) {
    const option = options.find(o => o.value === value)
    if (!option) {
      // Do not throw at import time: that would blank the whole panel. The
      // statusLabels test still fails when a label is missing.
      console.error(`statusLabels: no option label for "${value}"`)
    }
    map[value] = { label: option?.label ?? '—', tone }
  }
  return map
}

/** Labels with no other home are written here, once. */
function own<K extends string>(
  entries: Record<K, StatusEntry>
): Record<K, StatusEntry> {
  return entries
}

const accountTones = {
  active: 'success',
  inactive: 'warning',
  pending: 'info',
  banned: 'danger'
} satisfies Partial<Record<UserStatus, BadgeTone>>

export const STATUS: Record<StatusDomain, StatusMap> = {
  ride: fromOptions(rideStatusOptions, {
    idle: 'warning',
    pending: 'warning',
    driver_on_the_way: 'brand',
    arrived_pickup: 'info',
    picked_up: 'info',
    arrived_dropoff: 'info',
    completed: 'success',
    canceled: 'danger'
  } satisfies Record<RideStatusType, BadgeTone>),

  account: {
    ...fromOptions(userStatusOptions, accountTones),
    // `deleted` is in the lib enum but not in the filter options.
    deleted: { label: 'Eliminado', tone: 'neutral' }
  },

  online: fromOptions(isOnlineOptions, { true: 'success', false: 'neutral' }),

  wallet: own({
    active: { label: 'Activa', tone: 'success' },
    blocked: { label: 'Bloqueada', tone: 'danger' },
    // The row menu also writes `inactive`, which is outside the lib enum.
    inactive: { label: 'Inactiva', tone: 'warning' }
  } satisfies Record<WalletStatusEnumType | 'inactive', StatusEntry>),

  walletTopup: fromOptions(walletTopupStatusOptions, {
    pending: 'warning',
    processing: 'info',
    approved: 'success',
    rejected: 'danger',
    success: 'success',
    failed: 'danger',
    cancelled: 'neutral',
    timeout: 'neutral',
    reversed: 'warning'
  } satisfies Record<WalletTopupStatus, BadgeTone>),

  transactionType: fromOptions(TransactionTypeOptions, {
    credit: 'success',
    debit: 'danger',
    refund: 'info'
  } satisfies Record<TransactionType, BadgeTone>),

  document: {
    ...fromOptions(documentStatusOptions, {
      pending: 'warning',
      approved: 'success',
      rejected: 'danger'
    } satisfies Record<Exclude<DocumentStatus, 'none'>, BadgeTone>),
    none: { label: 'Sem documento', tone: 'neutral' }
  },

  vehicle: fromOptions(vehicleStatusOptions, {
    under_analysis: 'warning',
    validated: 'success',
    rejected: 'danger'
  } satisfies Record<VehicleStatusEnumType, BadgeTone>),

  application: {
    ...fromOptions(ApplicationStatusOptions, {
      pending: 'warning',
      approved: 'success',
      rejected: 'danger'
    } satisfies Record<ApplicationStatus, BadgeTone>),
    under_review: { label: 'Em análise', tone: 'info' }
  },

  // `type_candidacy` is the free text the website writes today.
  applicationType: own({
    Motorista: { label: 'Motorista', tone: 'brand' },
    'Serviços Geral': { label: 'Serviços gerais', tone: 'neutral' }
  }),

  // Derived from the validity window and the `active` flag, not stored.
  promotion: own({
    active: { label: 'Activa', tone: 'success' },
    scheduled: { label: 'Agendada', tone: 'info' },
    inactive: { label: 'Inactiva', tone: 'warning' },
    expired: { label: 'Expirada', tone: 'neutral' }
  }),

  promotionType: own({
    percentage: { label: 'Percentagem', tone: 'brand' },
    fixed: { label: 'Valor fixo', tone: 'info' },
    free_ride: { label: 'Corrida grátis', tone: 'success' }
  } satisfies Record<PromotionType, StatusEntry>),

  promotionUsage: own({
    reserved: { label: 'Reservada', tone: 'warning' },
    used: { label: 'Utilizada', tone: 'success' },
    cancelled: { label: 'Cancelada', tone: 'danger' },
    expired: { label: 'Expirada', tone: 'neutral' }
  } satisfies Record<PromotionUsageStatus, StatusEntry>),

  withdrawal: own({
    pending: { label: 'Pendente', tone: 'warning' },
    approved: { label: 'Aprovado', tone: 'info' },
    rejected: { label: 'Rejeitado', tone: 'danger' },
    paid: { label: 'Pago', tone: 'success' }
  } satisfies Record<WithdrawalStatus, StatusEntry>),

  referralEarning: own({
    pending: { label: 'Pendente', tone: 'warning' },
    requested: { label: 'Pedido de saque', tone: 'info' },
    paid: { label: 'Pago', tone: 'success' },
    cancelled: { label: 'Cancelado', tone: 'neutral' }
  } satisfies Record<EarningStatus, StatusEntry>),

  rewardType: own({
    fixed: { label: 'Valor fixo', tone: 'info' },
    percentage: { label: 'Percentagem', tone: 'brand' }
  } satisfies Record<ReferralRewardType, StatusEntry>),

  auditAction: own({
    login: { label: 'Início de sessão', tone: 'success' },
    logout: { label: 'Fim de sessão', tone: 'neutral' },
    create: { label: 'Criação', tone: 'success' },
    read: { label: 'Consulta', tone: 'neutral' },
    update: { label: 'Alteração', tone: 'info' },
    delete: { label: 'Eliminação', tone: 'danger' },
    access: { label: 'Acesso', tone: 'brand' },
    error: { label: 'Erro', tone: 'danger' },
    custom: { label: 'Outra acção', tone: 'neutral' }
  } satisfies Record<LogActionType, StatusEntry>),

  auditModule: own({
    auth: { label: 'Autenticação', tone: 'neutral' },
    passengers: { label: 'Passageiros', tone: 'neutral' },
    drivers: { label: 'Motoristas', tone: 'neutral' },
    admins: { label: 'Administradores', tone: 'neutral' },
    applications: { label: 'Candidaturas', tone: 'neutral' },
    rides: { label: 'Corridas', tone: 'neutral' },
    realtime: { label: 'Tempo real', tone: 'neutral' },
    wallet: { label: 'Carteira', tone: 'neutral' },
    topup_requests: { label: 'Carregamentos', tone: 'neutral' },
    missions: { label: 'Missões', tone: 'neutral' },
    notifications: { label: 'Notificações', tone: 'neutral' },
    metrics: { label: 'Métricas', tone: 'neutral' },
    settings: { label: 'Configurações', tone: 'neutral' },
    documents: { label: 'Documentos', tone: 'neutral' },
    vehicles: { label: 'Viaturas', tone: 'neutral' },
    transactions: { label: 'Transacções', tone: 'neutral' },
    promotions: { label: 'Promoções', tone: 'neutral' },
    withdrawals: { label: 'Saques', tone: 'neutral' },
    pricing: { label: 'Preços', tone: 'neutral' },
    departments: { label: 'Departamentos', tone: 'neutral' },
    work: { label: 'Trabalho', tone: 'neutral' },
    system: { label: 'Sistema', tone: 'neutral' }
  } satisfies Record<AuditModule, StatusEntry>),

  auditSeverity: own({
    info: { label: 'Informação', tone: 'info' },
    warning: { label: 'Aviso', tone: 'warning' },
    critical: { label: 'Crítico', tone: 'danger' }
  } satisfies Record<AuditSeverity, StatusEntry>),

  notificationType: fromOptions(notificationTypeOptions, {
    ride: 'success',
    wallet: 'info',
    document: 'brand',
    system: 'neutral'
  } satisfies Record<NotificationType, BadgeTone>),

  notificationCategory: fromOptions(notificationCategoryOptions, {
    driver: 'info',
    passenger: 'success',
    admin: 'brand',
    all: 'neutral'
  } satisfies Record<NotificationCategory, BadgeTone>),

  missionCycle: own({
    daily: { label: 'Diária', tone: 'info' },
    weekly: { label: 'Semanal', tone: 'brand' },
    monthly: { label: 'Mensal', tone: 'neutral' }
  } satisfies Record<MissionType, StatusEntry>),

  department: own({
    active: { label: 'Activo', tone: 'success' },
    inactive: { label: 'Inactivo', tone: 'neutral' }
  }),

  // Labels come from the lib, so the panel and any other reader agree.
  adStatus: own({
    draft: { label: AD_STATUS_LABELS.draft, tone: 'neutral' },
    active: { label: AD_STATUS_LABELS.active, tone: 'success' },
    paused: { label: AD_STATUS_LABELS.paused, tone: 'warning' },
    archived: { label: AD_STATUS_LABELS.archived, tone: 'neutral' }
  } satisfies Record<AdStatus, StatusEntry>),

  adType: own({
    promo_code: { label: AD_TYPE_LABELS.promo_code, tone: 'brand' },
    app_screen: { label: AD_TYPE_LABELS.app_screen, tone: 'info' },
    partner: { label: AD_TYPE_LABELS.partner, tone: 'success' },
    story: { label: AD_TYPE_LABELS.story, tone: 'warning' }
  } satisfies Record<AdType, StatusEntry>)
}
