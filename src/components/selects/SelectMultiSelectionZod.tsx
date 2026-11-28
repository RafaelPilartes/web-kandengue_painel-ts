import { Controller } from 'react-hook-form'
import Select from 'react-select'
import { fieldLabel } from '@/components/ui/field'
import { cn } from '@/lib/tailwind-merge'
import { selectClassNames } from './selectClassNames'

interface OptionOption {
  value: string
  label: string
}

interface SelectMultiSelectionZodProps {
  control?: any
  error?: any
  isDisabled?: boolean
  name: string
  label?: string
  defaultValue?: OptionOption[]
  options: OptionOption[]
  onOptionChange: (selected: string[]) => void
}

const SELECT_ALL_OPTION: OptionOption = {
  value: '__all__',
  label: '--- Selecionar todas as opções ---'
}

export function SelectMultiSelectionZod({
  control,
  error,
  isDisabled = false,
  name,
  label,
  options,
  defaultValue = [],
  onOptionChange
}: SelectMultiSelectionZodProps) {
  const allOptions = [SELECT_ALL_OPTION, ...options]

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={name}
          className={cn(fieldLabel, 'mb-1.5 block')}
        >
          {label}
        </label>
      )}

      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue}
        rules={{ required: 'Por favor, selecione pelo menos uma opção!' }}
        render={({ field }) => {
          const handleChange = (selected: readonly OptionOption[] | null) => {
            if (!selected) {
              field.onChange([])
              onOptionChange([])
              return
            }

            const selectedArray = [...selected] // torna mutável

            const isSelectAllSelected = selectedArray.some(
              opt => opt.value === SELECT_ALL_OPTION.value
            )

            const allAlreadySelected =
              selectedArray.length - 1 === options.length

            let finalSelected: OptionOption[]

            if (isSelectAllSelected && !allAlreadySelected) {
              // Selecionar todas
              finalSelected = [...options]
            } else if (isSelectAllSelected && allAlreadySelected) {
              // Desmarcar tudo
              finalSelected = []
            } else {
              // Seleção manual
              finalSelected = selectedArray.filter(
                opt => opt.value !== SELECT_ALL_OPTION.value
              )
            }

            field.onChange(finalSelected)
            onOptionChange(finalSelected.map(opt => opt.value))
          }

          return (
            <Select
              {...field}
              isMulti
              isDisabled={isDisabled}
              options={allOptions}
              value={field.value}
              placeholder="Seleccione uma opção"
              onChange={handleChange}
              classNamePrefix="react-select"
              unstyled
              classNames={selectClassNames<OptionOption, true>()}
            />
          )
        }}
      />

      {error && (
        <span className="text-xs text-red-500 py-1 block">{error.message}</span>
      )}
    </div>
  )
}
