export interface FormatHint {
  readonly kind: 'json' | 'xml'
  readonly isValid: boolean
  readonly line?: number | undefined
  readonly column?: number | undefined
  readonly error?: string | undefined
}
