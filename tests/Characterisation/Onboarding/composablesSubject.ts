// The one file that knows where the composables of the tours and the
// daily tips live: the step that drives a running tour and rings its
// target, the daily tip and its Show me, and the card after an update.
// The suites beside it are frozen through the conversion; only these
// bindings move.
import type { ComputedRef, Ref } from 'vue'
import type { Tip } from '../../../src/Modules/Onboarding/Domain/Tip'
import type { Tour, TourStep } from '../../../src/Modules/Onboarding/Domain/Tour'
import * as daily from '../../../src/renderer/src/features/onboarding/useDailyTip.js'
import * as releases from '../../../src/renderer/src/features/onboarding/useReleaseOffer.js'
import * as showMe from '../../../src/renderer/src/features/onboarding/useTipShowMe.js'
import * as tourStep from '../../../src/renderer/src/features/onboarding/useTourStep.js'
import { useUiStore } from '../../../src/renderer/src/stores/uiStore.js'

export type { Tour }

export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export type Measure = (selector: string) => Box | null

export interface Ring {
  rect: Box
  ['zone']: boolean
}

export interface TourStepView {
  step: ComputedRef<TourStep | null>
  rect: ComputedRef<Box | null>
  rings: ComputedRef<Ring[]>
  visible: ComputedRef<boolean>
  remeasure: () => void
}

export const useTourStep = (opts?: { measure?: Measure }): TourStepView =>
  tourStep.useTourStep(opts)

export const measureTarget = (selector: string): Box | null => tourStep.measureTarget(selector)

export const resolveSelector = (
  selector: string,
  examples: { example: string; v2: string } | null
): string => tourStep.resolveSelector(selector, examples) as string

export interface DailyTipView {
  tip: ComputedRef<Tip | null>
  visible: ComputedRef<boolean>
  top: Ref<number>
}

export const useDailyTip = (): DailyTipView => daily.useDailyTip()

export interface ReleaseOfferView {
  cardTours: ComputedRef<Tour[]>
  single: ComputedRef<Tour | null>
  version: ComputedRef<string>
  visible: ComputedRef<boolean>
}

export const useReleaseOffer = (): ReleaseOfferView =>
  releases.useReleaseOffer() as unknown as ReleaseOfferView

export interface TipShowMeView {
  tip: ComputedRef<Tip | null>
  rect: Ref<Box | null>
  canShow: ComputedRef<boolean>
  visible: ComputedRef<boolean>
}

export const useTipShowMe = (opts?: { measure?: Measure }): TipShowMeView =>
  showMe.useTipShowMe(opts)

// The window's shell, by the members the tours read and write.
export interface WindowShell {
  sidebarQuery: string
  lastSnippetFill: { snippetId: string } | null
}

export const windowShell = (): WindowShell => useUiStore()

// The progress file as the tips keep it, or null where none is.
export interface KeptProgress {
  readonly schema?: number
  readonly tips: {
    readonly shownOn: string | null
    readonly seen: string[]
    readonly known: string[]
    readonly ['on']: boolean
  }
}

export const keptProgress = (): KeptProgress | null =>
  JSON.parse(localStorage.getItem('diffbro.onboarding') ?? 'null') as KeptProgress | null
