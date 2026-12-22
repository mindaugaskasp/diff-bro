export interface FormatBanner {
  readonly message: string
  // Nothing here can be formatted: it is shown as a fault.
  readonly isInvalid: boolean
  readonly canFormatBoth: boolean
  readonly formatSide: 'left' | 'right' | null
  readonly formatLabel: string
  readonly dismissSides: ('left' | 'right')[]
}
