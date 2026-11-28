// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { AppError } from '@/domain/errors/AppError'

const executeGetByEmail = vi.fn()

vi.mock('@/domain/usecases/adminUseCase', () => ({
  adminUseCase: { executeGetByEmail }
}))
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: () => ({}),
  useQuery: () => ({})
}))
vi.mock('@/hooks/useCursorList', () => ({ useCursorList: () => ({}) }))
vi.mock('@/observability/audit', () => ({ withAudit: (fn: () => unknown) => fn() }))

const { useAdminsActions } = await import('../AdminViewModel')

describe('fetchAdminByEmail (login lookup)', () => {
  beforeEach(() => {
    executeGetByEmail.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('returns the admin when found', async () => {
    executeGetByEmail.mockResolvedValue({ id: 'adm-1' })
    const { result } = renderHook(() => useAdminsActions())
    await expect(result.current.fetchAdminByEmail('a@x.com')).resolves.toEqual({
      id: 'adm-1'
    })
  })

  it('returns null when the admin does not exist', async () => {
    executeGetByEmail.mockResolvedValue(null)
    const { result } = renderHook(() => useAdminsActions())
    await expect(
      result.current.fetchAdminByEmail('a@x.com')
    ).resolves.toBeNull()
  })

  it('throws on permission-denied instead of reporting "not found"', async () => {
    executeGetByEmail.mockRejectedValue(
      new AppError('permission-denied', 'no role claim')
    )
    const { result } = renderHook(() => useAdminsActions())
    await expect(result.current.fetchAdminByEmail('a@x.com')).rejects.toMatchObject({
      code: 'permission-denied'
    })
  })

  it('swallows other errors as null', async () => {
    executeGetByEmail.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useAdminsActions())
    await expect(
      result.current.fetchAdminByEmail('a@x.com')
    ).resolves.toBeNull()
  })
})
