import { useQueries } from '@tanstack/react-query'
import { useId, useMemo, useState } from 'react'
import Select from 'react-select'
import type { GroupBase, InputActionMeta } from 'react-select'
import { SEARCH_MIN_LENGTH } from '@rafaelpilartes/kandengue-shared/functions'
import { fieldLabel } from '@/components/ui/field'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import {
  useEntitiesByIds,
  type EntityCollection
} from '@/hooks/useEntitiesByIds'
import { userUseCase } from '@/domain/usecases/userUseCase'
import { driverUseCase } from '@/domain/usecases/driverUseCase'
import { adminUseCase } from '@/domain/usecases/adminUseCase'
import type { AdminEntity } from '@/core/entities/Admin'
import type { DriverEntity } from '@/core/entities/Driver'
import type { UserEntity } from '@/core/entities/User'
import { cn } from '@/lib/tailwind-merge'
import { selectClassNames } from './selectClassNames'

export type Entity = EntityCollection

export interface PickedEntity {
  id: string
  entity: Entity
  name?: string
  phone?: string
  email?: string
}

interface EntityOption extends PickedEntity {
  value: string
  label: string
}

type OptionGroup = GroupBase<EntityOption>

/**
 * Equality filters for a search over any of the collections. The use cases are
 * typed per entity, and a call through the `useCases` union needs a filter all
 * three accept, hence the intersection: pass only fields the picked
 * collections share (for example `status`).
 */
type SearchFilters = Partial<UserEntity> &
  Partial<DriverEntity> &
  Partial<AdminEntity>

interface EntitySearchSelectProps {
  entity: Entity | Entity[]
  isMulti?: boolean
  value: string | string[] | null
  onChange: (ids: string[], entities: PickedEntity[]) => void
  /** Equality filters applied to every search (e.g. `{ status: 'active' }`). */
  filters?: SearchFilters
  label?: string
  placeholder?: string
  disabled?: boolean
  error?: string
  id?: string
  isClearable?: boolean
}

const GROUP_LABELS: Record<Entity, string> = {
  users: 'Passageiros',
  drivers: 'Motoristas',
  admins: 'Administradores'
}

const useCases = {
  users: userUseCase,
  drivers: driverUseCase,
  admins: adminUseCase
} as const

interface PersonLike {
  id: string
  name?: string
  phone?: string
  email?: string
}

function toOption(entity: Entity, doc: PersonLike): EntityOption {
  return {
    value: doc.id,
    label: doc.name || 'Sem nome',
    id: doc.id,
    entity,
    name: doc.name,
    phone: doc.phone,
    email: doc.email
  }
}

/**
 * Searches the entities in the given collections by exact id or by prefix of
 * name, phone or email (one query per collection, in parallel). Below
 * SEARCH_MIN_LENGTH nothing is queried.
 */
function useSearchEntities(
  entities: Entity[],
  term: string,
  filters?: SearchFilters
) {
  const active = term.trim().length >= SEARCH_MIN_LENGTH
  return useQueries({
    queries: entities.map(collection => ({
      queryKey: [collection, 'search', term, filters],
      queryFn: async () => {
        const docs: PersonLike[] = await useCases[collection].executeSearch(
          term,
          { filters, limit: 10 }
        )
        return docs.map(doc => toOption(collection, doc))
      },
      enabled: active,
      staleTime: 30_000
    })),
    combine: results => ({
      byEntity: results.map(r => r.data ?? []),
      isLoading: results.some(r => r.isFetching)
    })
  })
}

function OptionLabel({
  option,
  inMenu
}: {
  option: EntityOption
  inMenu: boolean
}) {
  const detail = [option.phone, option.email].filter(Boolean).join(' · ')
  return (
    <div className="flex flex-col">
      <span>{option.label}</span>
      {inMenu && detail && (
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {detail}
        </span>
      )}
    </div>
  )
}

export function EntitySearchSelect({
  entity,
  isMulti = false,
  value,
  onChange,
  filters,
  label,
  placeholder = 'Pesquisar por nome, telefone, email ou ID',
  disabled = false,
  error,
  id,
  isClearable = true
}: EntitySearchSelectProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const entities = useMemo(
    () => (Array.isArray(entity) ? entity : [entity]),
    // The caller usually passes a literal array: key on its content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [Array.isArray(entity) ? entity.join(',') : entity]
  )
  const grouped = entities.length > 1

  const [inputValue, setInputValue] = useState('')
  const term = useDebouncedValue(inputValue.trim(), 300)
  const hasTerm = inputValue.trim().length >= SEARCH_MIN_LENGTH

  const { byEntity, isLoading } = useSearchEntities(entities, term, filters)

  const options = useMemo<Array<EntityOption | OptionGroup>>(() => {
    if (!grouped) return byEntity[0] ?? []
    return entities
      .map((collection, index) => ({
        label: GROUP_LABELS[collection],
        options: byEntity[index] ?? []
      }))
      .filter(group => group.options.length > 0)
  }, [byEntity, entities, grouped])

  // Options already picked in this component keep their label even after the
  // search moves on.
  const [picked, setPicked] = useState<Map<string, EntityOption>>(new Map())

  const ids = useMemo(
    () => (value == null ? [] : Array.isArray(value) ? value : value ? [value] : []),
    [value]
  )

  // Ids that arrive from outside (an edited record) and were not picked here:
  // load them by id, looking in each requested collection.
  const unresolved = ids.filter(selectedId => !picked.has(selectedId))
  const users = useEntitiesByIds(
    'users',
    entities.includes('users') ? unresolved : []
  )
  const drivers = useEntitiesByIds(
    'drivers',
    entities.includes('drivers') ? unresolved : []
  )
  const admins = useEntitiesByIds(
    'admins',
    entities.includes('admins') ? unresolved : []
  )

  const selected = useMemo<EntityOption[]>(
    () =>
      ids.map(selectedId => {
        const known = picked.get(selectedId)
        if (known) return known
        for (const [collection, lookup] of [
          ['users', users.byId],
          ['drivers', drivers.byId],
          ['admins', admins.byId]
        ] as const) {
          const doc = lookup.get(selectedId)
          if (doc && entities.includes(collection)) {
            return toOption(collection, doc)
          }
        }
        return {
          value: selectedId,
          label: selectedId,
          id: selectedId,
          entity: entities[0]
        }
      }),
    [ids, picked, users.byId, drivers.byId, admins.byId, entities]
  )

  const handleChange = (next: unknown) => {
    const chosen = (
      next == null ? [] : Array.isArray(next) ? next : [next]
    ) as EntityOption[]
    setPicked(prev => {
      const copy = new Map(prev)
      chosen.forEach(option => copy.set(option.id, option))
      return copy
    })
    onChange(
      chosen.map(option => option.id),
      chosen.map(({ id: optionId, entity: kind, name, phone, email }) => ({
        id: optionId,
        entity: kind,
        name,
        phone,
        email
      }))
    )
  }

  const handleInputChange = (next: string, meta: InputActionMeta) => {
    // Keep what was typed when the menu closes or the input blurs would clear
    // the search for no reason; only typing and an explicit clear change it.
    if (meta.action === 'input-change') setInputValue(next)
    else if (meta.action === 'set-value') setInputValue('')
  }

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className={cn(fieldLabel, 'mb-1.5 block')}>
          {label}
        </label>
      )}

      <Select<EntityOption, boolean, OptionGroup>
        inputId={inputId}
        aria-label={label}
        options={options}
        isMulti={isMulti}
        isDisabled={disabled}
        isClearable={isClearable}
        isLoading={hasTerm && (isLoading || inputValue.trim() !== term)}
        value={isMulti ? selected : (selected[0] ?? null)}
        inputValue={inputValue}
        onInputChange={handleInputChange}
        onChange={handleChange}
        // Matching happens in Firestore (id or prefix of name, phone, email),
        // so what comes back must not be filtered again by label.
        filterOption={() => true}
        getOptionValue={option => option.id}
        formatOptionLabel={(option, { context }) => (
          <OptionLabel option={option} inMenu={context === 'menu'} />
        )}
        placeholder={placeholder}
        noOptionsMessage={() =>
          hasTerm ? 'Sem resultados' : 'Escreva pelo menos 2 caracteres'
        }
        loadingMessage={() => 'A pesquisar…'}
        classNamePrefix="react-select"
        unstyled
        classNames={selectClassNames<EntityOption, boolean>()}
      />

      {error && (
        <span className="errorMessage block py-1 text-red-600 text-xs">
          {error}
        </span>
      )}
    </div>
  )
}
