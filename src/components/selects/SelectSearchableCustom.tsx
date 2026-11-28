import { fieldLabel } from '@/components/ui/field'
import { cn } from '@/lib/tailwind-merge'
import { useState } from 'react'
import Select from 'react-select'
import { selectClassNames } from './selectClassNames'

interface OptionSelect {
  value: string
  label: string
}

interface SelectSearchableCustomProps {
  isDisabled?: boolean // Define se o select está desabilitado
  name: string
  label?: string
  defaultValue?: string
  options: OptionSelect[]
  onOptionChange: (value: string) => void
  error?: string // Mensagem de erro
}

export function SelectSearchableCustom({
  isDisabled = false,
  name,
  label,
  options,
  defaultValue,
  onOptionChange,
  error
}: SelectSearchableCustomProps) {
  const [selectedOption, setSelectedOption] = useState<OptionSelect | null>(
    options.find(option => option.value === defaultValue) || null
  )

  const handleChange = (option: OptionSelect | null) => {
    setSelectedOption(option)
    onOptionChange(option ? option.value : '')
  }

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={name} className={cn(fieldLabel, 'mb-1.5 block')}>
          {label}
        </label>
      )}

      <Select
        inputId={name}
        options={options}
        isDisabled={isDisabled}
        classNamePrefix="react-select"
        placeholder="Seleccione"
        isSearchable
        isClearable
        value={selectedOption}
        unstyled
        classNames={selectClassNames<OptionSelect>()}
        noOptionsMessage={() => 'Sem resultados'}
        onChange={handleChange}
      />

      {error && (
        <span className="errorMessage py-1 text-red-600 text-xs">{error}</span>
      )}
    </div>
  )
}
