import type { StoreDefinition } from 'pinia'
import type { TourOutcome } from '../Domain/Progress/OnboardingState'
import type { Tip } from '../Domain/Tip/Tip'
import type { Tour } from '../Domain/Tour/Tour'
import type { TourStep } from '../Domain/Tour/TourStep'
import type { TourRow } from '../Domain/Tour/TourRow'
import type { OnboardingStoreState } from './OnboardingStoreState'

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
