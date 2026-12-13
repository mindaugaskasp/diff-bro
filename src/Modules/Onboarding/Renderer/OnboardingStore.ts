import type { StoreDefinition } from 'pinia'
import type { OnboardingState, TourOutcome } from '../Domain/Progress/OnboardingState'
import type { Tip } from '../Domain/Tip/Tip'
import type { Tour, TourStep } from '../Domain/Tour/Tour'
import type { TourRow } from '../Domain/Tour/tourRows'

interface RunningTour {
  id: string
  index: number
  // The tab the later steps happen in.
  tabId: string | null
}

export interface TourSample {
  readonly tabId: string
  readonly files: readonly { readonly name: string; readonly content: string }[]
}

export interface DiagramExamples {
  readonly example: string
  readonly v2: string
}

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

interface OnboardingReaders {
  tourOf: (id: string) => Tour | null
  tour: Tour | null
  step: TourStep | null
  stepNumber: number
  stepCount: number
  labelKey: string
  tourTabId: string | null
  isRunning: boolean
  isOffering: boolean
  pendingReleases: string[]
  tourRows: { tours: TourRow[]; releases: { version: string; rows: TourRow[] }[] }
  tipOf: (id: string | null) => Tip | null
  tipQueue: string[]
}

export interface TourActions {
  init: () => void
  persist: () => void
  start: (id: string) => void
}

export interface TourStarts {
  // From the Tours page: the core tour replays on the start screen.
  take: (id: string) => Promise<void>
  replay: () => void
  // A tour that runs in the sidebar, like Snippets or Diagrams.
  startTour: (id: string) => Promise<void>
  loadSample: () => Promise<void>
}

export interface StepActions {
  advance: (event: string) => void
  noteTourTab: (tabId: string, event: string) => void
  noteSampleSaved: (entryId: string) => void
  noteSnippetSaved: (id: string) => void
  fillSample: () => void
}

export interface EndActions {
  skip: () => void
  finish: () => void
  endTour: (outcome: TourOutcome) => void
}

export interface OfferActions {
  noteOwnComparison: () => void
  dismissDone: () => void
  // Off for nothing but a plain no.
  setOfferTours: (isOn: unknown) => void
}

export interface ReleaseActions {
  presentReleases: (ids: readonly string[]) => void
  laterReleases: () => void
  dismissReleases: () => void
  showReleaseTour: () => Promise<void>
  openReleaseTours: () => void
}

export interface TipActions {
  today: () => string
  // The window came to the front on this local date.
  noteFront: (day: string) => void
  presentTip: () => void
  closeTip: () => void
  knowTip: () => void
}

export interface TipSwitches {
  setShowTips: (isOn: unknown) => void
  bringBackTips: () => void
  showTip: () => void
  endShowMe: () => void
}

type OnboardingActions = TourActions &
  TourStarts &
  StepActions &
  EndActions &
  OfferActions &
  ReleaseActions &
  TipActions &
  TipSwitches

export type OnboardingGetters = {
  [Reader in keyof OnboardingReaders]: (state: OnboardingStoreState) => OnboardingReaders[Reader]
}

export type OnboardingSelf = OnboardingStoreState & OnboardingReaders & OnboardingActions
export type OnboardingStoreDefinition = StoreDefinition<
  'onboarding',
  OnboardingStoreState,
  OnboardingGetters,
  OnboardingActions
>
export type OnboardingStore = ReturnType<OnboardingStoreDefinition>
