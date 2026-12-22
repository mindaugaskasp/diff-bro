import type { Library } from '../Domain/Progress/Library'
import type { DiagramExamples } from './DiagramExamples'
import type { TourSample } from './TourSample'
export interface OnboardingPorts {
  readonly progress: {
    // The progress file, parsed; null where there is none.
    readonly fileContents: () => unknown
    readonly store: (text: string) => void
    readonly library: () => Library
  }
  readonly appVersion: () => string
  // The sample pair, loaded into a tab of its own; null where none came.
  readonly openSample: () => Promise<TourSample | null>
  readonly fillTab: (tabId: string, text: string) => void
  // The sidebar readied for a tour; null where its examples cannot be had.
  readonly prepareTour: (id: string) => Promise<{ readonly examples?: DiagramExamples } | null>
  readonly prepareTip: (prepare: string | undefined) => void
  readonly window: {
    readonly showStart: () => void
    readonly closeSettings: () => void
    readonly openSettings: (page: string) => void
    // The Snippets tour fills the date in for its blanks.
    readonly setFillDates: (isOn: boolean) => void
  }
}
