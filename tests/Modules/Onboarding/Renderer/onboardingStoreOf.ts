import type { OnboardingPorts } from '../../../../src/Modules/Onboarding/renderer'
import { createOnboardingStore } from '../../../../src/Modules/Onboarding/renderer'

// A store of the tours on ports that record and refuse nothing.
interface Recorded {
  readonly written: string[]
  readonly filled: string[]
}

const quiet = (): void => undefined

const portsOf = (
  recorded: Recorded,
  tourReady: Awaited<ReturnType<OnboardingPorts['prepareTour']>>
): OnboardingPorts => ({
  progress: {
    fileContents: () => null,
    store: (text): void => {
      recorded.written.push(text)
    },
    library: () => ({ diffs: 0, snippets: [], exampleTag: 'example' })
  },
  appVersion: () => '0.18.0',
  openSample: async () => Promise.resolve(null),
  fillTab: (tabId): void => {
    recorded.filled.push(tabId)
  },
  prepareTour: async () => Promise.resolve(tourReady),
  prepareTip: quiet,
  window: { showStart: quiet, closeSettings: quiet, openSettings: quiet, setFillDates: quiet }
})

type Ready = Awaited<ReturnType<OnboardingPorts['prepareTour']>>

export const storeOf = (
  tourReady: Ready = {}
): { tour: ReturnType<ReturnType<typeof createOnboardingStore>>; recorded: Recorded } => {
  const recorded: Recorded = { written: [], filled: [] }
  return { tour: createOnboardingStore(portsOf(recorded, tourReady))(), recorded }
}
