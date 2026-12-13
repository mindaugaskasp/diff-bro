type CoachSide = 'bottom' | 'right' | 'top' | 'inside' | 'zone'

export interface TourStep {
  readonly id: string
  // The event that completes it.
  readonly advanceOn: string
  // A [data-tour] selector, or one of a snippet's, {example} and {v2}
  // standing for the Diagrams tour's two snippets.
  readonly target: string
  // More controls ringed beside the target.
  readonly also?: readonly string[]
  readonly side?: CoachSide
  // Drawn by its own surface, not as a coach mark.
  readonly ['inline']?: boolean
  // Shown only while the tour's tab is on screen; closing it skips.
  readonly ['onTab']?: boolean
  // False draws no ring round the target.
  readonly ['ring']?: boolean
  // The target is a drop zone, outlined dashed.
  readonly ['zone']?: boolean
  // Blanks the body shows as chips.
  readonly tokens?: readonly string[]
  readonly actionKey?: string
  // A name the body shows in bold.
  readonly nameKey?: string
  // Where the mark moves, with other words, while that target shows.
  readonly alt?: {
    readonly target: string
    readonly side?: CoachSide
    readonly titleKey: string
    readonly bodyKey: string
  }
  readonly titleKey: string
  readonly bodyKey?: string
}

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
