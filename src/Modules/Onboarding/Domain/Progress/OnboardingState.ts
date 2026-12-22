import type { TipState } from '../Tip/TipState'
export type TourOutcome = 'done' | 'skipped'

// What the progress file holds, less its schema, under the file's names.
export interface OnboardingState {
  // The card after an update.
  ['offerTours']: boolean
  tours: Record<string, TourOutcome>
  // The core tour's offer on a fresh install.
  ['offer']: boolean
  // The version release tours were last offered at.
  version: string | null
  // Release tours closed with the cross, or there before the install.
  known: string[]
  tips: TipState
}
