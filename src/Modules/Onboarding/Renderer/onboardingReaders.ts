import { coachTourOf } from './coachTourOf'
import { CORE_TOUR } from '../Domain/Tour/coreTour'
import { isOfferOpen } from '../Domain/Release/isOfferOpen'
import { pendingReleases } from '../Domain/Release/pendingReleases'
import { tipQueue } from '../Domain/Tip/tipQueue'
import { tourRows } from '../Domain/Tour/tourRows'
import type { OnboardingPorts } from './OnboardingPorts'
import type { OnboardingGetters } from './OnboardingStore'

export function onboardingReaders(ports: OnboardingPorts): OnboardingGetters {
  return {
    tourOf: (state) => (id) => state.registry.find((tour) => tour.id === id) ?? null,
    tour: (state) => coachTourOf(state),
    step: (state) =>
      state.running ? (coachTourOf(state)?.steps[state.running.index] ?? null) : null,
    stepNumber: (state) => (state.running?.index ?? 0) + 1,
    stepCount: (state) => (coachTourOf(state) ?? CORE_TOUR).steps.length,
    labelKey: (state) => (coachTourOf(state) ?? CORE_TOUR).labelKey,
    tourTabId: (state) => state.running?.tabId ?? null,
    isRunning: (state) => state.running !== null,
    isOffering: (state) =>
      state.running ? state.running.id === 'core' && state.running.index === 0 : isOfferOpen(state),
    pendingReleases: (state) => pendingReleases(state, state.registry, ports.appVersion()),
    tourRows: (state) => tourRows(state, state.registry, ports.appVersion()),
    tipOf: (state) => (id) => state.tipRegistry.find((tip) => tip.id === id) ?? null,
    tipQueue: (state) => tipQueue(state.tips, state.tipRegistry, ports.appVersion())
  }
}
