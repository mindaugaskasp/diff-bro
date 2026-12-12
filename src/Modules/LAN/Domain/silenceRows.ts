// Literal keys, so the catalogue check can see them.
export const SILENCE_ROWS: readonly {
  readonly choice: number | 'forever'
  readonly labelKey: string
}[] = [
  { choice: 1, labelKey: 'lan.silence.choice.1' },
  { choice: 5, labelKey: 'lan.silence.choice.5' },
  { choice: 10, labelKey: 'lan.silence.choice.10' },
  { choice: 30, labelKey: 'lan.silence.choice.30' },
  { choice: 60, labelKey: 'lan.silence.choice.60' },
  { choice: 1440, labelKey: 'lan.silence.choice.1440' },
  { choice: 'forever', labelKey: 'lan.silence.choice.forever' }
]
