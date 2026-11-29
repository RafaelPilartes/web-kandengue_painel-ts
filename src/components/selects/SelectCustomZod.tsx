import { SelectField } from '@/components/ui/field'
import { Controller } from 'react-hook-form'

interface OptionOption {
  value: string
  label: string
}

interface SelectCustomZodProps {
  control?: any // Controlador do react-hook-form
  error?: any // Erros do react-hook-form
  isDisabled?: boolean // Erros do react-hook-form
  name: string
  label?: string
  /** Help shown under the field while there is no error. */
  hint?: string
  defaultValue?: string
  options: OptionOption[]
  onOptionChange: (text: string) => void
}

/** A react-hook-form select drawn as the panel's `SelectField`. */
export function SelectCustomZod({
  control,
  error,
  isDisabled = false,
  name,
  label,
  hint,
  options,
  defaultValue,
  onOptionChange,
  ...inputProps
}: SelectCustomZodProps) {
  return (
    <div className="w-full">
      <Controller
        name={name}
        control={control}
        defaultValue={defaultValue}
        rules={{ required: 'Por favor, preencha este campo!' }}
        render={({ field }) => (
          <SelectField
            {...field}
            {...inputProps}
            id={name}
            label={label ?? name}
            hint={hint}
            error={error?.message}
            value={field.value ?? ''}
            disabled={isDisabled}
            placeholder="Seleccione uma opção"
            options={options}
            onChange={e => {
              field.onChange(e.target.value) // updates the form value
              onOptionChange(e.target.value)
            }}
          />
        )}
      />
    </div>
  )
}
