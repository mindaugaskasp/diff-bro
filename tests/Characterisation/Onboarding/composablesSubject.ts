// The one file that knows where the composables of the tours and the
// daily tips live: the step that drives a running tour and rings its
// target, the daily tip and its Show me, and the card after an update.
// The suites beside it are frozen through the conversion; only these
// bindings move.
import type { ComputedRef, Ref } from 'vue'
import type { Tip } from '../../../src/Modules/Onboarding/Domain/Tip/Tip'
import type { Tour } from '../../../src/Modules/Onboarding/Domain/Tour/Tour'
import * as daily from '../../../src/App/RendererProcess/Onboarding/useDailyTip'
import * as releases from '../../../src/App/RendererProcess/Onboarding/useReleaseOffer'
import * as showMe from '../../../src/App/RendererProcess/Onboarding/useTipShowMe'
import * as tourStep from '../../../src/App/RendererProcess/Onboarding/useTourStep'
import * as own from '../../../src/Modules/Onboarding/renderer'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'
import type { TourStep } from '../../../src/Modules/Onboarding/Domain/Tour/TourStep'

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
  rings: ComputedRef<readonly Ring[]>
  visible: ComputedRef<boolean>
  remeasure: () => void
}

export const useTourStep = (opts?: { measure?: Measure }): TourStepView =>
  tourStep.useTourStep(opts)

export const measureTarget = (selector: string): Box | null => own.measureTarget(selector)

export const resolveSelector = (
  selector: string,
  examples: { example: string; v2: string } | null
): string => own.resolveSelector(selector, examples)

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

export const useReleaseOffer = (): ReleaseOfferView => releases.useReleaseOffer()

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
  lastSnippetFill: { readonly snippetId: string | null } | null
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
