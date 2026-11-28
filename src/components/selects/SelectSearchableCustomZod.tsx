import { Controller } from 'react-hook-form'
import Select from 'react-select'
import { fieldLabel } from '@/components/ui/field'
import { cn } from '@/lib/tailwind-merge'
import { selectClassNames } from './selectClassNames'

interface OptionSelect {
  value: string
  label: string
}

interface SelectSearchableCustomZodProps {
  control?: any // Controlador do react-hook-form
  error?: any // Erros do react-hook-form
  isDisabled?: boolean // Define se o select está desabilitado
  name: string
  label?: string
  defaultValue?: string
  options: OptionSelect[]
  onOptionChange: (value: string) => void
}
export function SelectSearchableCustomZod({
  control,
  error,
  isDisabled = false,
  name,
  label,
  options,
  defaultValue,
  onOptionChange
}: SelectSearchableCustomZodProps) {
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
        defaultValue={
          options.find(option => option.value === defaultValue) || ''
        }
        rules={{ required: 'Por favor, preencha este campo!' }}
        render={({ field }) => (
          <Select<OptionSelect, false>
            {...field}
            inputId={name}
            options={options}
            isDisabled={isDisabled}
            classNamePrefix="react-select"
            placeholder="Seleccione uma opção"
            isSearchable
            isClearable
            value={
              options.find(option => option.value === field.value) || undefined
            }
            unstyled
            classNames={selectClassNames<OptionSelect>()}
            onChange={option => {
              field.onChange(option ? option.value : undefined) // Atualiza o react-hook-form com o valor selecionado
              onOptionChange(option ? option.value : '') // Chama o callback
            }}
          />
        )}
      />

      {error && (
        <span className="errorMessage py-1 text-red-600 text-xs">
          {error.message}
        </span>
      )}
    </div>
  )
}
