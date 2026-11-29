import { describe, expect, it, vi } from 'vitest'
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
  AdStatus,
  AdType,
  EarningStatus,
  PromotionType,
  PromotionUsageStatus,
  ReferralRewardType,
  WithdrawalStatus
} from '@rafaelpilartes/kandengue-shared/types'
import type { AuditModule, AuditSeverity } from '@/interfaces/IAuditLog'
import { RIDE_STATUSES } from '../rideStatus'
import { STATUS, type StatusDomain } from '../statusLabels'

/**
 * Lib enums are types only, so they cannot be iterated. Each list below is a
 * `Record<Union, true>`: `tsc` fails here when the lib adds a value, and the
 * keys give the runtime list the assertions need.
 */
const ENUMS: Partial<Record<StatusDomain, Record<string, true>>> = {
  ride: {
    idle: true, pending: true, driver_on_the_way: true, arrived_pickup: true,
    picked_up: true, arrived_dropoff: true, completed: true, canceled: true
  } satisfies Record<RideStatusType, true>,
  account: {
    active: true, inactive: true, pending: true, banned: true, deleted: true
  } satisfies Record<UserStatus, true>,
  wallet: { active: true, blocked: true } satisfies Record<
    WalletStatusEnumType,
    true
  >,
  walletTopup: {
    pending: true, processing: true, approved: true, rejected: true,
    success: true, failed: true, cancelled: true, timeout: true, reversed: true
  } satisfies Record<WalletTopupStatus, true>,
  transactionType: { credit: true, debit: true, refund: true } satisfies Record<
    TransactionType,
    true
  >,
  document: {
    none: true, pending: true, approved: true, rejected: true
  } satisfies Record<DocumentStatus, true>,
  vehicle: {
    under_analysis: true, validated: true, rejected: true
  } satisfies Record<VehicleStatusEnumType, true>,
  application: { pending: true, approved: true, rejected: true } satisfies Record<
    ApplicationStatus,
    true
  >,
  promotionType: { percentage: true, fixed: true, free_ride: true } satisfies Record<
    PromotionType,
    true
  >,
  promotionUsage: {
    reserved: true, used: true, cancelled: true, expired: true
  } satisfies Record<PromotionUsageStatus, true>,
  withdrawal: {
    pending: true, approved: true, rejected: true, paid: true
  } satisfies Record<WithdrawalStatus, true>,
  referralEarning: {
    pending: true, requested: true, paid: true, cancelled: true
  } satisfies Record<EarningStatus, true>,
  rewardType: { fixed: true, percentage: true } satisfies Record<
    ReferralRewardType,
    true
  >,
  auditAction: {
    login: true, logout: true, create: true, read: true, update: true,
    delete: true, access: true, error: true, custom: true
  } satisfies Record<LogActionType, true>,
  auditModule: {
    auth: true, passengers: true, drivers: true, admins: true,
    applications: true, rides: true, realtime: true, wallet: true,
    topup_requests: true, missions: true, notifications: true, metrics: true,
    settings: true, documents: true, vehicles: true, transactions: true,
    promotions: true, withdrawals: true, pricing: true, departments: true, work: true,
    system: true
  } satisfies Record<AuditModule, true>,
  auditSeverity: { info: true, warning: true, critical: true } satisfies Record<
    AuditSeverity,
    true
  >,
  notificationType: {
    ride: true, wallet: true, document: true, system: true
  } satisfies Record<NotificationType, true>,
  notificationCategory: {
    driver: true, passenger: true, admin: true, all: true
  } satisfies Record<NotificationCategory, true>,
  missionCycle: { daily: true, weekly: true, monthly: true } satisfies Record<
    MissionType,
    true
  >,
  adStatus: {
    draft: true, active: true, paused: true, archived: true
  } satisfies Record<AdStatus, true>,
  adType: {
    promo_code: true, app_screen: true, partner: true, story: true
  } satisfies Record<AdType, true>,
  online: { true: true, false: true }
}

describe('STATUS labels', () => {
  for (const [domain, values] of Object.entries(ENUMS)) {
    it(`covers every ${domain} value with a label`, () => {
      const map = STATUS[domain as StatusDomain]
      const missing = Object.keys(values!).filter(v => !map[v]?.label)
      expect(missing, `${domain} has no label for: ${missing.join(', ')}`).toEqual(
        []
      )
    })
  }

  it('covers every ride status of the local lifecycle list', () => {
    const missing = RIDE_STATUSES.filter(v => !STATUS.ride[v])
    expect(missing).toEqual([])
  })

  it('never uses a raw value as the label', () => {
    for (const [domain, map] of Object.entries(STATUS)) {
      // `applicationType` keys are the website's own display text.
      if (domain === 'applicationType') continue
      for (const [value, entry] of Object.entries(map)) {
        expect(entry.label, `${domain}.${value}`).not.toBe(value)
        expect(entry.label.trim()).not.toBe('')
      }
    }
  })

  it('uses clear Angolan Portuguese for ride statuses', () => {
    expect(STATUS.ride.arrived_pickup.label).toBe('Chegou ao local de recolha')
    expect(STATUS.ride.picked_up.label).toBe('Passageiro a bordo')
  })
})

describe('fromOptions with a missing option', () => {
  it('does not throw at import time; the label falls back to a dash', async () => {
    vi.resetModules()
    vi.doMock('@/data/selectOption', async importOriginal => {
      const actual = await importOriginal<typeof import('@/data/selectOption')>()
      return { ...actual, isOnlineOptions: [{ value: 'true', label: 'Disponível' }] }
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const mod = await import('../statusLabels')
    expect(mod.STATUS.online.false.label).toBe('—')
    expect(mod.STATUS.online.true.label).toBe('Disponível')
    expect(spy).toHaveBeenCalled()
    vi.doUnmock('@/data/selectOption')
    vi.resetModules()
  })

  it('online labels are Disponível / Indisponível', () => {
    expect(STATUS.online.true.label).toBe('Disponível')
    expect(STATUS.online.false.label).toBe('Indisponível')
  })
})
