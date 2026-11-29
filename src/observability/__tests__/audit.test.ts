// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const post = vi.fn()
vi.mock('@/modules/Api/rest/Api.dao', () => ({ default: { post } }))
vi.mock('@/modules/Api/firebase/auditLog.dao', () => ({
  FirebaseAuditLogDAO: class {}
}))

const { AuditService, withAudit, auditService } = await import(
  '@/observability/audit'
)

const URL = '/api/v1/admin/audit-events'
const ADMIN = {
  id: 'adm-1',
  name: 'Rita',
  email: 'r@x.ao',
  role: 'general_management'
} as any

const INPUT = {
  action: 'update' as const,
  module: 'drivers' as const,
  description: 'Edited the driver',
  target_id: 'dri-1',
  target_type: 'driver'
}

// Lets the fire-and-forget audit in `withAudit` settle.
const flush = () => new Promise(r => setTimeout(r, 0))

beforeEach(() => {
  post.mockReset()
  post.mockResolvedValue({ id: 'log-1' })
  sessionStorage.clear()
  // No geolocation in the test environment: location is simply absent.
  Object.defineProperty(navigator, 'geolocation', {
    value: undefined,
    configurable: true
  })
  auditService.setAdmin(ADMIN)
})

afterEach(() => {
  auditService.setAdmin(null)
  vi.restoreAllMocks()
})

describe('AuditService.log', () => {
  it('posts the event to the API, without actor, time, IP or user agent', async () => {
    await auditService.log(INPUT)

    expect(post).toHaveBeenCalledTimes(1)
    const [url, body] = post.mock.calls[0]
    expect(url).toBe(URL)
    expect(body).toMatchObject({
      action: 'update',
      module: 'drivers',
      description: 'Edited the driver',
      success: true
    })
    for (const key of [
      'admin_id',
      'admin_name',
      'admin_email',
      'admin_role',
      'created_at',
      'ip_address',
      'user_agent',
      'origin'
    ]) {
      expect(body).not.toHaveProperty(key)
    }
  })

  it('does nothing without an admin', async () => {
    auditService.setAdmin(null)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await auditService.log(INPUT)
    expect(post).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalled()
  })

  it('never rejects, and reports the failure to the console', async () => {
    const err = new Error('boom')
    post.mockRejectedValue(err)
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(auditService.log(INPUT)).resolves.toBeUndefined()

    expect(spy).toHaveBeenCalledWith(
      '[AuditService] Failed to record audit event',
      err
    )
  })

  it('redacts sensitive keys, serialises dates and caps big snapshots', async () => {
    await auditService.log({
      ...INPUT,
      new_data: {
        name: 'x',
        password: 'p',
        nested: { token: 't' },
        when: new Date('2026-01-01T00:00:00.000Z')
      },
      previous_data: { blob: 'x'.repeat(40 * 1024) }
    })

    const body = post.mock.calls[0][1]
    expect(body.new_data).toEqual({
      name: 'x',
      password: '[REDACTED]',
      nested: { token: '[REDACTED]' },
      when: '2026-01-01T00:00:00.000Z'
    })
    expect(body.previous_data._omitted).toBe('too_large')
    expect(typeof body.previous_data.bytes).toBe('number')
  })

  it('does not call ipify', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}'))
    const service = new AuditService()
    service.setAdmin(ADMIN)
    await service.initialize()
    await service.log(INPUT)
    expect(
      fetchSpy.mock.calls.some(c => String(c[0]).includes('ipify'))
    ).toBe(false)
  })
})

describe('AuditService.logLogin / logLogout', () => {
  it('logLogin(false) without an admin session posts nothing', async () => {
    auditService.setAdmin(null)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    await auditService.logLogin(false, 'a@b.ao', 'wrong password')
    expect(post).not.toHaveBeenCalled()
  })

  it('logLogin(true) with an admin posts a login event', async () => {
    await auditService.logLogin(true, 'r@x.ao')
    const body = post.mock.calls[0][1]
    expect(body).toMatchObject({ action: 'login', module: 'auth', success: true })
  })

  it('logLogout awaits the post', async () => {
    let done = false
    post.mockImplementation(async () => {
      await flush()
      done = true
    })
    await auditService.logLogout()
    expect(done).toBe(true)
    expect(post.mock.calls[0][1]).toMatchObject({
      action: 'logout',
      module: 'auth'
    })
  })
})

describe('location lookup that never answers', () => {
  it('logLogout still posts after 3 s when the permission prompt is ignored', async () => {
    vi.useFakeTimers()
    try {
      // The browser is waiting on the permission prompt: no callback, ever.
      Object.defineProperty(navigator, 'geolocation', {
        value: { getCurrentPosition: vi.fn() },
        configurable: true
      })
      let finished = false
      const p = auditService.logLogout().then(() => {
        finished = true
      })

      await vi.advanceTimersByTimeAsync(2900)
      expect(finished).toBe(false)
      expect(post).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(200)
      await p
      expect(finished).toBe(true)
      expect(post).toHaveBeenCalledTimes(1)
      expect(post.mock.calls[0][1].location).toBeUndefined()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('location is sent as coordinates, never to a third party', () => {
  const geo = (impl: (ok: (p: any) => void, err: () => void) => void) =>
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition: vi.fn(impl) },
      configurable: true
    })

  it('sends coordinates when geolocation resolves, with no external fetch', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}'))
    geo(ok => ok({ coords: { latitude: -8.84, longitude: 13.23 } }))

    await auditService.log(INPUT)

    expect(post.mock.calls[0][1].location).toEqual({
      latitude: -8.84,
      longitude: 13.23
    })
    expect(fetchSpy).not.toHaveBeenCalled()
    const hosts = fetchSpy.mock.calls.map(c => String(c[0]))
    expect(hosts.join(' ')).not.toMatch(/nominatim|ipify/)
  })

  it('sends the event without location when geolocation is denied', async () => {
    geo((_ok, err) => err())
    await expect(auditService.log(INPUT)).resolves.toBeUndefined()
    expect(post).toHaveBeenCalledTimes(1)
    expect(post.mock.calls[0][1].location).toBeUndefined()
  })
})

describe('withAudit', () => {
  it('returns the result and records success: true', async () => {
    await expect(withAudit(async () => 42, INPUT)).resolves.toBe(42)
    await flush()
    expect(post.mock.calls[0][1]).toMatchObject({ success: true })
  })

  it('rethrows the same error and records a critical failure', async () => {
    const err = new Error('nope')
    await expect(
      withAudit(async () => {
        throw err
      }, INPUT)
    ).rejects.toBe(err)
    await flush()
    expect(post.mock.calls[0][1]).toMatchObject({
      success: false,
      severity: 'critical',
      error_message: 'nope'
    })
  })

  it('does not wait for the audit, and survives its failure', async () => {
    post.mockImplementation(() => new Promise(() => {})) // never settles
    await expect(withAudit(async () => 'ok', INPUT)).resolves.toBe('ok')

    post.mockReset()
    post.mockRejectedValue(new Error('500'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(withAudit(async () => 'ok', INPUT)).resolves.toBe('ok')
    await flush()
    expect(spy).toHaveBeenCalledWith(
      '[AuditService] Failed to record audit event',
      expect.any(Error)
    )
  })
})
