import { defineStore } from 'pinia'
import { localDay } from '../Domain/Tip/localDay'
import { progressOf } from '../Domain/Progress/progressOf'
import { TIPS } from '../Domain/Tip/tips'
import { TOURS } from '../Domain/Tour/tours'
import { endActions } from './endActions'
import { offerActions } from './offerActions'
import { onboardingReaders } from './onboardingReaders'
import type { OnboardingPorts } from './OnboardingPorts'
import type { OnboardingStoreDefinition } from './OnboardingStore'
import { releaseActions } from './releaseActions'
import { stepActions } from './stepActions'
import { tipActions } from './tipActions'
import { tipSwitches } from './tipSwitches'
import { tourActions } from './tourActions'
import { tourStarts } from './tourStarts'
import type { OnboardingStoreState } from './OnboardingStoreState'

const stateOf = (ports: OnboardingPorts): OnboardingStoreState => ({
  ...progressOf(ports.progress.fileContents(), ports.progress.library(), localDay(new Date())),
  registry: [...TOURS],
  releaseCard: null,
  running: null,
  sample: null,
  sampleEntryId: null,
  examples: null,
  snippetId: null,
  doneCard: null,
  tipRegistry: [...TIPS],
  tipDue: null,
  tipCard: null,
  tipShowMe: null
})

// The tours, run step by step, the card offering a release's own tours,
// and the daily tip: what of them is kept goes to the progress file.
export function createOnboardingStore(ports: OnboardingPorts): OnboardingStoreDefinition {
  return defineStore('onboarding', {
    state: () => stateOf(ports),
    getters: onboardingReaders(ports),
    actions: {
      ...tourActions(ports),
      ...tourStarts(ports),
      ...stepActions(ports),
      ...endActions(ports),
      ...offerActions(),
      ...releaseActions(ports),
      ...tipActions(),
      ...tipSwitches(ports)
    }
  })
}
