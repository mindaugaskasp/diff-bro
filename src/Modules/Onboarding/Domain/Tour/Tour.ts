import type { TourStep } from './TourStep'
export interface Tour {
  readonly id: string
  // The release that shipped it.
  readonly introducedIn: string
  // A release's own tour, offered once after an update.
  readonly ['release']?: boolean
  readonly labelKey: string
  readonly nameKey: string
  readonly summaryKey: string
  readonly hue: 'diff' | 'snippet' | 'inspect'
  readonly icon: string
  readonly doneCard?: {
    readonly titleKey: string
    readonly bodyKey?: string
    readonly footKey?: string
    readonly next?: readonly string[]
  }
  readonly steps: readonly TourStep[]
}
