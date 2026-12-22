// The tips as the progress file keeps them.
export interface TipState {
  ['on']: boolean
  // Closed with "Knew this already".
  known: string[]
  seen: string[]
  // The local date a tip last showed.
  shownOn: string | null
  // The day a fresh install began.
  since: string | null
}
