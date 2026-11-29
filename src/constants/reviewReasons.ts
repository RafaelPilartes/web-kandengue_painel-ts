/**
 * Frequent rejection reasons per review queue, offered as chips in the
 * rejection dialog. They are text a person reads, hence Portuguese.
 * Decided by Claude Code; to be reviewed by the owner.
 */

/** Minimum length of a rejection reason (vehicles and documents). */
export const REJECTION_REASON_MIN_LENGTH = 5

export const VEHICLE_REJECTION_PRESETS = [
  'Foto da viatura desfocada ou escura',
  'A matrícula não se lê na foto',
  'A matrícula da foto não é a indicada',
  'Falta o documento do seguro',
  'Falta o título de propriedade',
  'Viatura não cumpre os requisitos do serviço'
] as const

export const DOCUMENT_REJECTION_PRESETS = [
  'Documento ilegível ou desfocado',
  'Documento fora da validade',
  'O nome não corresponde ao do motorista',
  'Falta a frente ou o verso',
  'Não é o documento pedido'
] as const

export const TOPUP_REJECTION_PRESETS = [
  'O comprovativo não se lê',
  'O valor do comprovativo é diferente do pedido',
  'A transferência não entrou na conta',
  'Comprovativo repetido de outro pedido',
  'O IBAN de destino não é o da Kandengue'
] as const

export const WITHDRAWAL_REJECTION_PRESETS = [
  'Os dados bancários estão incompletos',
  'O IBAN não é válido',
  'O titular não corresponde ao utilizador',
  'Ganhos em verificação'
] as const

export const APPLICATION_REJECTION_PRESETS = [
  'Documentos ilegíveis',
  'Documentos em falta',
  'Não cumpre a idade mínima',
  'Viatura não cumpre os requisitos',
  'Sem carta de condução válida'
] as const
