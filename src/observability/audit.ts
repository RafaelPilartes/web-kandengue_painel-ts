// Observabilidade, não acesso a dados.
//
// Não é um usecase de propósito: tem estado mutável de sessão (`setAdmin`,
// chamado do login e do PrivateRoute), recolhe contexto do browser, e o
// `withAudit` é um decorador que os próprios usecases chamam para se
// registarem. Convertê-lo poria a camada a depender de si mesma.
import { FirebaseAuditLogDAO } from '@/modules/Api/firebase/auditLog.dao'
import ApiDAO from '@/modules/Api/rest/Api.dao'
import type {
  AuditLogInterface,
  AuditLogInput,
  AuditLocation
} from '@/interfaces/IAuditLog'
import type { AdminInterface } from '@/interfaces/IAdmin'
import type { ListResponseType } from '@/interfaces/IApiResponse'

// Reads (Registos, the per-target history) still go straight to Firestore;
// writes go through the API, which sets the actor, time and IP itself.
const auditLogDAO = new FirebaseAuditLogDAO()

const AUDIT_EVENTS_URL = '/api/v1/admin/audit-events'
// Same number as the API schema: a bigger snapshot would turn the whole event
// into a 400, so it is replaced by a marker instead.
const SNAPSHOT_MAX_BYTES = 32 * 1024

function getSessionId(): string {
  let sessionId = sessionStorage.getItem('audit_session_id')
  if (!sessionId) {
    sessionId = `sess-${Date.now()}_${Math.floor(Math.random() * 10000)}`
    sessionStorage.setItem('audit_session_id', sessionId)
  }
  return sessionId
}

function stripSensitiveFields(data: any): any {
  if (data === null || data === undefined) return data
  if (data instanceof Date) return data
  if (Array.isArray(data)) {
    return data.map(item => stripSensitiveFields(item))
  }
  if (typeof data === 'object') {
    const stripped: Record<string, any> = {}
    for (const [key, value] of Object.entries(data)) {
      if (['password', 'token', 'secret', 'senha'].includes(key.toLowerCase())) {
        stripped[key] = '[REDACTED]'
      } else {
        stripped[key] = stripSensitiveFields(value)
      }
    }
    return stripped
  }
  return data
}

// Dates -> ISO strings, class instances -> plain objects, undefined dropped.
function toSnapshot(data: unknown): Record<string, unknown> | undefined {
  if (data === null || data === undefined) return undefined
  const plain = JSON.parse(JSON.stringify(stripSensitiveFields(data)))
  const bytes = JSON.stringify(plain).length
  return bytes <= SNAPSHOT_MAX_BYTES ? plain : { _omitted: 'too_large', bytes }
}

async function getSessionLocation(): Promise<AuditLocation | undefined> {
  const cached = sessionStorage.getItem('audit_location')
  if (cached) {
    try {
      return JSON.parse(cached)
    } catch {
      // ignore
    }
  }

  return new Promise(resolve => {
    if (!navigator.geolocation) {
      resolve(undefined)
      return
    }

    navigator.geolocation.getCurrentPosition(
      async position => {
        const location: AuditLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        }

        // Try reverse geocoding via free API
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${position.coords.latitude}&lon=${position.coords.longitude}&format=json`,
            { signal: AbortSignal.timeout(3000) }
          )
          if (res.ok) {
            const geo = await res.json()
            location.city =
              geo.address?.city || geo.address?.town || geo.address?.village
            location.country = geo.address?.country
          }
        } catch {
          // geocoding is best-effort
        }

        sessionStorage.setItem('audit_location', JSON.stringify(location))
        resolve(location)
      },
      () => resolve(undefined),
      { timeout: 5000, maximumAge: 300000 }
    )
  })
}

// The browser's own timeout only starts after the permission is granted, so an
// ignored prompt would hang forever. Location is optional: give up after 3 s.
const LOCATION_WAIT_MS = 3000

function getSessionLocationBounded(): Promise<AuditLocation | undefined> {
  let timer: ReturnType<typeof setTimeout>
  const giveUp = new Promise<undefined>(resolve => {
    timer = setTimeout(() => resolve(undefined), LOCATION_WAIT_MS)
  })
  return Promise.race([getSessionLocation(), giveUp]).finally(() =>
    clearTimeout(timer)
  )
}

export class AuditService {
  private admin: AdminInterface | null = null

  setAdmin(admin: AdminInterface | null) {
    this.admin = admin
  }

  async initialize() {
    await getSessionLocationBounded()
  }

  async log(input: AuditLogInput): Promise<void> {
    if (!this.admin) {
      console.warn('[AuditService] No admin set, skipping audit log')
      return
    }

    try {
      const location = await getSessionLocationBounded()

      // The actor, the time, the IP and the user agent are NOT sent: the API
      // takes them from the verified token and the request.
      await ApiDAO.post(AUDIT_EVENTS_URL, {
        action: input.action,
        module: input.module,
        description: input.description,
        severity: input.severity,
        target_id: input.target_id,
        target_type: input.target_type,
        target_label: input.target_label,
        previous_data: toSnapshot(input.previous_data),
        new_data: toSnapshot(input.new_data),
        changed_fields: input.changed_fields,
        success: input.success ?? true,
        error_message: input.error_message,
        session_id: getSessionId(),
        location
      })
    } catch (err) {
      // Never blocks the admin's action, but it is visible.
      console.error('[AuditService] Failed to record audit event', err)
    }
  }

  async logLogin(success: boolean, email: string, errorMessage?: string) {
    // Without an admin session there is no token for the API to trust, so a
    // failed login cannot be recorded from the browser.
    if (!this.admin) {
      console.warn(
        '[AuditService] Login attempt not recorded (no admin session):',
        email
      )
      return
    }

    await this.log({
      action: 'login',
      module: 'auth',
      description: success
        ? `Login bem-sucedido: ${email}`
        : `Tentativa de login falhada: ${email}`,
      severity: success ? 'info' : 'warning',
      target_type: 'admin',
      target_label: email,
      success,
      error_message: errorMessage
    })
  }

  async logLogout() {
    await this.log({
      action: 'logout',
      module: 'auth',
      description: `Logout: ${this.admin?.email}`,
      severity: 'info'
    })
  }

  /**
   * One cursor page of audit entries, newest first, by equality filters
   * (admin, module, action, severity). The old offset shim is gone: `after` is
   * the id of the last entry of the previous page.
   */
  async getPage(options: {
    filters?: Partial<AuditLogInterface>
    limit?: number
    after?: string
  }): Promise<ListResponseType<AuditLogInterface[]>> {
    return auditLogDAO.getAll({
      filters: options.filters,
      orderBy: 'created_at',
      orderDirection: 'desc',
      limit: options.limit,
      after: options.after
    })
  }

  /** Total of entries matching the equality filters (one aggregate read). */
  async count(filters?: Partial<AuditLogInterface>): Promise<number> {
    return auditLogDAO.count({ filters })
  }

  /**
   * The audit entries of **one target** (a ride, a driver, a document), newest
   * first.
   *
   * The query lives in the DAO and **does not go through `getAll`** — the
   * engine always imposes an `orderBy`, and combining that with the equality
   * on `target_id` required a composite index that does not exist. The why is
   * written in `auditLog.dao.ts`.
   */
  async getByTarget(targetId: string, max = 50): Promise<AuditLogInterface[]> {
    return auditLogDAO.getByTarget(targetId, max)
  }
}

// Singleton instance
export const auditService = new AuditService()

/**
 * Helper: wraps an async action with audit logging.
 * Logs success or error automatically.
 */
export async function withAudit<T>(
  fn: () => Promise<T>,
  input: AuditLogInput
): Promise<T> {
  try {
    const result = await fn()
    // Not awaited: `log` never rejects, and the screen must not wait for it.
    void auditService.log({ ...input, success: true })
    return result
  } catch (error: any) {
    void auditService.log({
      ...input,
      success: false,
      severity: 'critical',
      error_message: error.message || 'Erro desconhecido'
    })
    throw error
  }
}
