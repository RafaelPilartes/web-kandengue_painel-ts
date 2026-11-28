import { FormField } from '@/components/ui/field'
import { Controller } from 'react-hook-form'

interface CustomInputProps {
  control?: any // react-hook-form controller
  error?: any // react-hook-form field error
  isDisabled?: boolean
  type: string
  htmlFor: string
  label: string
  /** Help shown under the field while there is no error. */
  hint?: string
  defaultValue?: string
  placeholder?: string
  required?: boolean
}

/** A react-hook-form text input drawn as the panel's `FormField`. */
export function CustomInput({
  control,
  error,
  isDisabled = false,
  type,
  htmlFor,
  label,
  hint,
  defaultValue,
  placeholder,
  required
}: CustomInputProps) {
  return (
    <div className="w-full">
      <Controller
        name={htmlFor}
        control={control}
        defaultValue=""
        rules={{ required: 'Por favor, preencha este campo!' }}
        render={({ field }) => (
          <FormField
            type={type}
            defaultValue={defaultValue}
            disabled={isDisabled}
            id={htmlFor}
            label={label}
            hint={hint}
            error={error?.message}
            {...field}
            placeholder={placeholder ? placeholder : ''}
            required={required}
          />
        )}
      />
    </div>
  )
}
