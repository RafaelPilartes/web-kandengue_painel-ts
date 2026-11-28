import { describe, it, expect } from 'vitest'
import { BaseUseCase } from '@/domain/usecases/BaseUseCase'

// ── O caminho que estava partido ──
// O `run()` só consegue escolher a mensagem certa se o erro lhe chegar com
// o `code` do Firebase intacto. Um `catch` intermédio que re-lance com
// `new Error(err.message)` descarta-o, e tudo passa a "erro inesperado".
describe('run() preserva o código do erro', () => {
  class Failing extends BaseUseCase {
    protected readonly context = 'Teste'
    withCode(code: string) {
      return this.run('op', async () => {
        throw Object.assign(new Error('mensagem crua do Firebase'), { code })
      })
    }
    withoutCode() {
      return this.run('op', async () => {
        // O anti-padrão: embrulhar e perder o `code`.
        throw new Error('mensagem crua do Firebase')
      })
    }
  }
  const uc = new Failing()

  it('um erro de auth chega com a mensagem própria, sem o contexto lá dentro', async () => {
    await expect(uc.withCode('auth/invalid-credential')).rejects.toMatchObject({
      code: 'invalid-credential',
      message: 'E-mail ou senha incorretos.',
      context: '[Teste.op]'
    })
  })

  it('um erro sem código continua a ser genérico — é o que se quer evitar', async () => {
    await expect(uc.withoutCode()).rejects.toMatchObject({
      code: 'unknown',
      message: 'Ocorreu um erro inesperado.'
    })
  })
})
