export interface DiffHandoff {
  readonly entry: Readonly<Record<string, unknown>>
  readonly recipientFps: readonly string[]
  readonly subjectTemplate?: string | undefined
  readonly note?: string | undefined
  readonly shouldReveal?: boolean | undefined
}
