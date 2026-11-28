import { describe, it, expect, vi, beforeEach } from 'vitest'

const getIdToken = vi.fn()

let currentUser: { getIdToken: typeof getIdToken } | null = { getIdToken }
let authReady: Promise<void> = Promise.resolve()

vi.mock('@/config/firebase.config', () => ({
  auth: {
    authStateReady: () => authReady,
    get currentUser() {
      return currentUser
    }
  }
}))

const axiosRequest = vi.fn()
vi.mock('axios', () => ({
  default: Object.assign(
    (config: unknown) => axiosRequest(config),
    { create: vi.fn() }
  )
}))

const ApiDAO = (await import('@/modules/Api/rest/Api.dao')).default

describe('ApiDAO — injecção do ID token', () => {
  beforeEach(() => {
    axiosRequest.mockReset()
    axiosRequest.mockResolvedValue({ data: { ok: true } })
    getIdToken.mockReset()
    getIdToken.mockResolvedValue('token-abc')
    currentUser = { getIdToken }
    authReady = Promise.resolve()
  })

  it('waits for the session restore before reading the user', async () => {
    currentUser = null
    let release!: () => void
    authReady = new Promise<void>(resolve => {
      release = () => {
        currentUser = { getIdToken }
        resolve()
      }
    })

    const pending = ApiDAO.get('/api/v1/x')
    release()
    await pending

    expect(axiosRequest.mock.calls[0][0].headers.Authorization).toBe('Bearer token-abc')
  })

  it('anexa Authorization em POST sem headers explícitos', async () => {
    await ApiDAO.post('/api/v1/x', { a: 1 })

    expect(axiosRequest).toHaveBeenCalledTimes(1)
    const config = axiosRequest.mock.calls[0][0]
    expect(config.headers.Authorization).toBe('Bearer token-abc')
  })

  it('anexa Authorization em GET', async () => {
    await ApiDAO.get('/api/v1/x')

    expect(axiosRequest.mock.calls[0][0].headers.Authorization).toBe(
      'Bearer token-abc'
    )
  })

  it('preserva os headers que o chamador passou', async () => {
    await ApiDAO.post('/api/v1/x', { a: 1 }, { 'X-Custom': 'v' })

    const headers = axiosRequest.mock.calls[0][0].headers
    expect(headers['X-Custom']).toBe('v')
    expect(headers.Authorization).toBe('Bearer token-abc')
  })

  it('um Authorization explícito ganha ao injectado', async () => {
    await ApiDAO.post('/api/v1/x', {}, { Authorization: 'Bearer manual' })

    expect(axiosRequest.mock.calls[0][0].headers.Authorization).toBe(
      'Bearer manual'
    )
  })

  it('um Authorization explícito passa mesmo com token de sessão irrenovável', async () => {
    getIdToken.mockRejectedValue(new Error('network'))

    // O pushNotification.dao.ts passa o seu próprio token (FCM), alheio à
    // sessão do admin — não pode ser bloqueado por authHeader() rebentar.
    await ApiDAO.post('/api/v1/x', {}, { Authorization: 'Bearer manual' })

    expect(axiosRequest).toHaveBeenCalledTimes(1)
    expect(axiosRequest.mock.calls[0][0].headers.Authorization).toBe(
      'Bearer manual'
    )
  })

  it('não anexa nada quando não há sessão', async () => {
    currentUser = null

    await ApiDAO.get('/api/v1/x')

    expect(axiosRequest.mock.calls[0][0].headers.Authorization).toBeUndefined()
  })

  it('falha com mensagem clara se o token não renovar numa sessão activa', async () => {
    getIdToken.mockRejectedValue(new Error('network'))

    // Mascarar isto como pedido anónimo daria um 401 genérico ao admin.
    await expect(ApiDAO.get('/api/v1/x')).rejects.toThrow(/Sessão expirada/)
    expect(axiosRequest).not.toHaveBeenCalled()
  })
})
