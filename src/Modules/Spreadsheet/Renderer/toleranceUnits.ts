// The unit of a tolerance typed in. It is chosen and never told from the
// text: "50" as half a percent or as fifty pounds is not a thing to guess.
export const TOLERANCE_UNITS: readonly { readonly id: string; readonly label: string }[] = [
  { id: 'pct', label: '%' },
  { id: 'abs', label: 'abs' }
]
