import { Button } from '@/components/ui/button'
import { useState } from 'react'

// Lib
// Form
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

// ViewModels
import { useWalletsActions } from '@/viewModels/WalletViewModel'
import { driverUseCase } from '@/domain/usecases/driverUseCase'

// Components
import { AppModal } from '@/components/modal/AppModal'
import { CustomInput } from '@/components/input/InputLabel'
import { SelectCustomZod } from '@/components/selects/SelectCustomZod'
import { EntitySearchSelect } from '@/components/selects/EntitySearchSelect'

// Types
import type { modalCreateType } from '@/types/modal'

// Utils
import { showToast } from '@/utils/toasts'
import { findWalletOfDriver } from '../walletLookup'
import { mapFirebaseError } from '@/helpers/mapFirebaseError'

const walletStatusOptions = [
  { value: 'active', label: 'Activa' },
  { value: 'inactive', label: 'Inactiva' }
]

const currencyOptions = [
  { value: 'AOA', label: 'AOA — Kwanza' },
  { value: 'USD', label: 'USD — Dólar' }
]

/*
 * O formulário guarda o **id** do motorista, não o objecto inteiro.
 *
 * Antes as opções levavam o motorista serializado em JSON no `value`, o
 * campo registado chamava-se `user_id` mas o esquema validava `user`, e o
 * objecto só lá chegava por um `setValue` manual depois de um `JSON.parse`.
 * Funcionava por acaso — a validação passava porque o `setValue` corria
 * primeiro. Com o id, o campo registado e o validado são o mesmo, e o
 * motorista procura-se na lista que já está em memória.
 */
const formSchema = z.object({
  user_id: z.string().min(1, 'Seleccione um motorista'),
  // `coerce` porque o input devolve texto. Vazio passa a 0, que é o saldo
  // inicial natural de uma carteira nova.
  balance: z.coerce
    .number('O saldo deve ser numérico')
    .min(0, 'O saldo inicial não pode ser negativo'),
  status: z.enum(['active', 'inactive'], {
    error: () => ({ message: 'Seleccione um estado válido' })
  }),
  currency: z.enum(['AOA', 'USD'], {
    error: () => ({ message: 'Seleccione uma moeda válida' })
  })
})

/*
 * `z.coerce` faz a entrada e a saída divergirem: o input do formulário
 * entrega texto (`unknown` para o Zod) e o esquema devolve `number`. O
 * react-hook-form precisa de saber os dois — daí os três parâmetros de tipo
 * no `useForm`.
 */
type formInput = z.input<typeof formSchema>
type formOutput = z.output<typeof formSchema>

export function ModalCreateWallet({
  modalCreateRowIsOpen,
  setModalCreateRowIsOpen
}: modalCreateType<any>) {
  const { createWallet, fetchOneWalletByField } = useWalletsActions()
  const [isSending, setIsSending] = useState(false)

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<formInput, unknown, formOutput>({
    resolver: zodResolver(formSchema),
    defaultValues: { user_id: '', balance: 0, status: 'active', currency: 'AOA' }
  })

  function closeModal() {
    reset()
    setModalCreateRowIsOpen(false)
  }

  async function handleSubmitForm(dataForm: formOutput) {
    // The select only carries the id; the wallet embeds the whole driver.
    const driver = await driverUseCase.executeGetById(dataForm.user_id)

    if (!driver) {
      showToast('error', 'Motorista não encontrado. Actualize a página.')
      return
    }

    // Defence in depth: the picker already filters on status, but an id can be
    // pasted, and a wallet must never be created for a suspended/deleted driver.
    if (driver.status !== 'active') {
      showToast(
        'error',
        `O motorista ${driver.name ?? 'seleccionado'} não está activo. Só se cria carteira a motoristas activos.`
      )
      return
    }

    if (!driver.firebase_uid || !driver.id) {
      showToast(
        'error',
        `O registo do motorista ${driver.name ?? 'seleccionado'} está incompleto ` +
          '(falta o ID ou a conta Firebase associada). Sem isso a carteira ficaria ' +
          'inacessível na app. Corrija o registo do motorista primeiro.'
      )
      return
    }

    setIsSending(true)

    try {
      const existing = await findWalletOfDriver(fetchOneWalletByField, driver.id)

      if (existing) {
        showToast('error', 'O motorista seleccionado já tem uma carteira criada!')
        return
      }

      const resultSubmit = await createWallet.mutateAsync({
        user_id: driver.id,
        user: { ...driver, id: driver.id, firebase_uid: driver.firebase_uid },
        initial_balance: dataForm.balance,
        currency: dataForm.currency,
        status: dataForm.status
      })

      if (!resultSubmit?.walletId) {
        showToast('error', 'Houve algum erro durante a criação da carteira')
        return
      }

      showToast('success', 'Carteira criada com sucesso!')
      // Fecha já. O atraso de 2s que aqui estava só prendia o ecrã aberto
      // depois de o trabalho estar feito.
      closeModal()
    } catch (error) {
      showToast('error', String(mapFirebaseError(error)))
    } finally {
      setIsSending(false)
    }
  }

  return (
    <AppModal
      isOpen={modalCreateRowIsOpen}
      onClose={closeModal}
      title="Criar carteira"
      description="A carteira fica associada a um motorista activo, e só pode haver uma por motorista."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={closeModal} disabled={isSending}>
            Cancelar
          </Button>
          {/* The button lives in the footer, so it submits the form through `form`. */}
          <Button type="submit" form="form-criar-carteira" loading={isSending}>
            Criar carteira
          </Button>
        </>
      }
    >
      <form
        id="form-criar-carteira"
        onSubmit={handleSubmit(handleSubmitForm)}
        className="flex w-full flex-col gap-6"
      >
        <Controller
          name="user_id"
          control={control}
          render={({ field }) => (
            <EntitySearchSelect
              id="user_id"
              label="Motorista"
              entity="drivers"
              filters={{ status: 'active' }}
              value={field.value || null}
              onChange={ids => field.onChange(ids[0] ?? '')}
              error={errors.user_id?.message}
            />
          )}
        />

        <CustomInput
          htmlFor="balance"
          label="Saldo inicial"
          type="number"
          placeholder="0"
          control={control}
          error={errors.balance}
        />

        <SelectCustomZod
          name="status"
          label="Estado"
          control={control}
          error={errors.status}
          options={walletStatusOptions}
          defaultValue="active"
          onOptionChange={() => {}}
        />

        <SelectCustomZod
          name="currency"
          label="Moeda"
          control={control}
          error={errors.currency}
          options={currencyOptions}
          defaultValue="AOA"
          onOptionChange={() => {}}
        />
      </form>
    </AppModal>
  )
}
