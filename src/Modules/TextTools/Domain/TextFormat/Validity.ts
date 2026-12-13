export interface Validity {
  readonly isValid: boolean
  readonly error?: string
  readonly line?: number
  readonly column?: number
}
