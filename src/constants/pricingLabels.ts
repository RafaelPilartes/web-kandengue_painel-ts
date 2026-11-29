/**
 * The words the admin reads for the keys that pricing documents carry.
 * One place: the rules list, the rule drawer, the rule form and the simulator
 * all show a rule's group, and two copies of the table had already drifted.
 */

/**
 * A rule's stack group (`stack_group`). Rules of the same group do not add up.
 * Every value the API, its seed and the lib use is named here.
 */
const STACK_GROUP_LABELS: Record<string, string> = {
  weather: 'Clima',
  time: 'Horário',
  peak: 'Hora de ponta',
  night: 'Noite'
}

/** A group nobody named shows as a neutral word, never as its key. */
export const STACK_GROUP_FALLBACK_LABEL = 'Personalizado'

export const stackGroupLabel = (group: string): string =>
  STACK_GROUP_LABELS[group] ?? STACK_GROUP_FALLBACK_LABEL

/** The operating area (`group` of a region): provinces counted as one. */
const OPERATING_AREA_LABELS: Record<string, string> = {
  'grande-luanda': 'Grande Luanda'
}

export function operatingAreaLabel(key: string): string {
  return (
    OPERATING_AREA_LABELS[key] ??
    // An area nobody has named yet still reads better as words than as its key.
    key.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase())
  )
}
