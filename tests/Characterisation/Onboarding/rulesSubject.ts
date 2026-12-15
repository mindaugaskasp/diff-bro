// The one file that knows where the rules of the tours and the daily
// tips live: where a coach mark sits, the plan of the tours, what of it
// is kept, the releases a profile has yet to be offered, and the queue
// of tips. The suites beside it are frozen through the conversion; only
// these bindings move.
import * as own from '../../../src/Modules/Onboarding/renderer'

const placement = { COACH_W: own.COACH_WIDTH, coachPlacement: own.coachPlacement }
const schedule = {
  localDay: own.localDay,
  tipsOf: (stored: unknown, since?: { since: string | null }): unknown =>
    own.tipsOf(stored, since?.since ?? null),
  isTipDue: own.isTipDue,
  isTipQuiet: own.isTipQuiet,
  tipQueue: own.tipQueue,
  presentedTips: own.presentedTips,
  knewTip: own.knewTip,
  broughtBackTips: own.broughtBackTips
}
const LEGACY_TIPS = own.TIPS
const withExamples = (library: unknown): unknown => ({
  ...(library as object),
  exampleTag: 'example'
})
const plan = {
  ...own,
  isFreshProfile: (stored: unknown, library: unknown): unknown =>
    own.isFreshProfile(stored, withExamples(library) as never),
  onboardingOf: (stored: unknown, library: unknown): unknown =>
    own.onboardingOf(stored, withExamples(library) as never)
}
const registry = own

type Loose = (...given: readonly unknown[]) => unknown
const run = (rule: unknown, ...given: readonly unknown[]): never =>
  (rule as Loose)(...given) as never

export type Fields = Readonly<Record<string, unknown>>

// ── where a coach mark sits ──────────────────────────────────────────────────

export const COACH_WIDTH: number = placement.COACH_W
export interface Placed {
  left: number
  top: number
  pointer: 'up' | 'down' | 'left' | 'none'
  offset: number
}
export const coachPlacement = (placing: {
  rect: { x: number; y: number; w: number; h: number }
  side?: string
  height: number
  stage: { w: number; h: number }
}): Placed => run(placement.coachPlacement, placing)

// ── the tours ────────────────────────────────────────────────────────────────

export interface Tour extends Fields {
  readonly id: string
  readonly introducedIn: string
  readonly steps: readonly Fields[]
}

export const TOURS = registry.TOURS as unknown as readonly Tour[]
export const SAMPLE_LINE: string = registry.SAMPLE_LINE
export const tourById = (id: unknown): Tour | null => run(registry.tourById, id)
export const SCHEMA: number = plan.SCHEMA

export interface Library {
  diffs: number
  snippets: readonly { tags?: readonly string[] }[]
}

// The legacy state says its flags bare; the typed one asks them.
const FLAGS = [
  ['offerTours', 'shouldOfferTours'],
  ['offer', 'isOfferPending'],
  ['current', 'isCurrent']
] as const

const askedFlags = (state: unknown): Fields => {
  const held: Record<string, unknown> = { ...(state as object) }
  for (const [bare, question] of FLAGS) {
    if (bare in held) {
      held[question] = held[bare]
      Reflect.deleteProperty(held, bare)
    }
  }
  return held
}
const bare = (state: Fields): Fields => {
  const held: Record<string, unknown> = { ...state }
  for (const [said, question] of FLAGS) {
    if (question in held) {
      held[said] = held[question]
      Reflect.deleteProperty(held, question)
    }
  }
  return held
}

export const isFreshProfile = (stored: unknown, library: Library): boolean =>
  run(plan.isFreshProfile, stored, library)
// The progress a file holds, read back into range.
export const onboardingOf = (stored: unknown, library: Library): Fields =>
  askedFlags(run(plan.onboardingOf, stored, library))
// What of the progress is written to the file, under the file's names.
export const storedOnboarding = (state: Fields): Fields => run(plan.storedOnboarding, bare(state))
export const tourStatus = (tours: Fields, id: string): string => run(plan.tourStatus, tours, id)
export const isOfferOpen = (state: Fields): boolean => run(plan.isOfferOpen, bare(state))
export const endedTours = (tours: Fields, id: string, outcome: string): Fields =>
  run(plan.endedTours, tours, id, outcome)
export const isSampleFound = (seen: { query: unknown; panel: string; name: string }): boolean =>
  run(plan.isSampleFound, seen)
export const compareVersions = (older: unknown, newer: unknown): number =>
  run(plan.compareVersions, older, newer)
export const settledReleases = (
  state: Fields,
  tours: readonly Tour[],
  appVersion: string
): { version: string | null; known: string[] } =>
  run(plan.settledReleases, bare(state), tours, appVersion)
export const pendingReleases = (
  state: Fields,
  tours: readonly Tour[],
  appVersion: string
): string[] => run(plan.pendingReleases, bare(state), tours, appVersion)
export const releaseOffer = (
  pending: readonly string[],
  busy: { isRunning: boolean; isDialogOpen: boolean; hasDoneCard: boolean }
): string[] => run(plan.releaseOffer, pending, busy)
export const isNewTour = (state: Fields, tour: Tour, appVersion: string): boolean =>
  run(plan.isNewTour, bare(state), tour, appVersion)

export interface TourRow extends Fields {
  readonly id: string
  readonly isDone: boolean
  readonly isNew: boolean
}
export const tourRows = (
  state: Fields,
  tours: readonly Tour[],
  appVersion: string
): { tours: TourRow[]; releases: { version: string; rows: TourRow[] }[] } => {
  const rows = run(plan.tourRows, bare(state), tours, appVersion) as {
    tours: Record<string, unknown>[]
    releases: { version: string; rows: Record<string, unknown>[] }[]
  }
  const typedRow = (row: Record<string, unknown>): TourRow => row as TourRow
  return {
    tours: rows.tours.map(typedRow),
    releases: rows.releases.map((release) => ({ ...release, rows: release.rows.map(typedRow) }))
  }
}

// ── the daily tips ───────────────────────────────────────────────────────────

export interface TipState {
  isOn: boolean
  known: string[]
  seen: string[]
  shownOn: string | null
  since: string | null
}
const typedTips = (held: Record<string, unknown>): TipState => {
  const { on: isOn, ...rest } = held
  return { ...rest, isOn } as TipState
}
const legacyTips = ({ isOn, ...rest }: TipState): Fields => ({ ...rest, on: isOn })

export const TIPS = LEGACY_TIPS as unknown as readonly (Fields & { id: string })[]
export const localDay = (day: Date): string => run(schedule.localDay, day)
export const tipsOf = (stored: unknown, since?: string | null): TipState =>
  typedTips(
    since === undefined ? run(schedule.tipsOf, stored) : run(schedule.tipsOf, stored, { since })
  )
export const isTipDue = (tips: TipState, today: string): boolean =>
  run(schedule.isTipDue, legacyTips(tips), today)
export const isTipQuiet = (busy: {
  isRunning: boolean
  hasDoneCard: boolean
  hasReleaseCard: boolean
  isDialogOpen: boolean
  isOffering: boolean
  isFirstDay: boolean
}): boolean => run(schedule.isTipQuiet, busy)
export const tipQueue = (
  tips: TipState,
  tipRegistry: readonly Fields[],
  appVersion: string
): string[] => run(schedule.tipQueue, legacyTips(tips), tipRegistry, appVersion)
export const presentedTips = (tips: TipState, id: string, today: string): TipState =>
  typedTips(run(schedule.presentedTips, legacyTips(tips), id, today))
export const knewTip = (tips: TipState, id: string): TipState =>
  typedTips(run(schedule.knewTip, legacyTips(tips), id))
export const broughtBackTips = (tips: TipState): TipState =>
  typedTips(run(schedule.broughtBackTips, legacyTips(tips)))
