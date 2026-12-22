import type { OnboardingState } from '../Domain/Progress/OnboardingState'
import type { Tip } from '../Domain/Tip/Tip'
import type { Tour } from '../Domain/Tour/Tour'
import type { DiagramExamples } from './DiagramExamples'
import type { RunningTour } from './RunningTour'
import type { TourSample } from './TourSample'

export interface OnboardingStoreState extends OnboardingState {
  // The progress file is in this build's shape.
  ['current']: boolean
  registry: Tour[]
  // The release tours the card is offering.
  releaseCard: string[] | null
  running: RunningTour | null
  sample: TourSample | null
  sampleEntryId: string | null
  examples: DiagramExamples | null
  snippetId: string | null
  // The tour whose closing card is up.
  doneCard: string | null
  tipRegistry: Tip[]
  // The day a tip came due, waiting for a quiet moment.
  tipDue: string | null
  tipCard: string | null
  // The tip whose control Show me is lighting.
  tipShowMe: string | null
}
