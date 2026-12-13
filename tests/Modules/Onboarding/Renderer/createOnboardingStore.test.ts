import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { OnboardingPorts } from '../../../../src/Modules/Onboarding/renderer'
import { createOnboardingStore } from '../../../../src/Modules/Onboarding/renderer'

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

const storeOf = (
  tourReady: Ready = {}
): { tour: ReturnType<ReturnType<typeof createOnboardingStore>>; recorded: Recorded } => {
  const recorded: Recorded = { written: [], filled: [] }
  return { tour: createOnboardingStore(portsOf(recorded, tourReady))(), recorded }
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('a tour the registry has not', () => {
  it('has no step, counts and names as the core tour does, and moves on for nothing', () => {
    const { tour } = storeOf()
    tour.start('nope')
    tour.advance('sample-opened')
    tour.noteTourTab('tab', 'sample-opened')
    expect([tour.tour, tour.step, tour.stepCount, tour.labelKey, tour.tourOf('nope')]).toEqual([
      null,
      null,
      3,
      'onboarding.tryIt',
      null
    ])
    expect([tour.running, tour.tourTabId]).toEqual([{ id: 'nope', index: 0, tabId: null }, null])
  })
})

describe('a step past the last of its tour', () => {
  it('is no step', () => {
    const { tour } = storeOf()
    tour.start('core')
    tour.$patch({ running: { id: 'core', index: 9, tabId: null } })
    expect(tour.step).toBeNull()
  })
})

describe('before any tour runs', () => {
  it('stands at step one, with no tab to fill', () => {
    const { tour, recorded } = storeOf()
    tour.fillSample()
    expect([tour.stepNumber, tour.tourTabId, recorded.filled]).toEqual([1, null, []])
  })
})

describe('a tour whose sidebar cannot be readied', () => {
  it('does not start', async () => {
    const { tour } = storeOf(null)
    await tour.startTour('diagrams')
    expect(tour.isRunning).toBe(false)
  })
})

describe('a card closed with nothing on it', () => {
  it('makes nothing known, and is still kept', () => {
    const { tour, recorded } = storeOf()
    tour.dismissReleases()
    tour.knowTip()
    expect([tour.known, tour.tips.known, recorded.written.length]).toEqual([[], [], 2])
  })
})

describe('the day', () => {
  it('is today’s local date', () => {
    const now = new Date()
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part) => String(part).padStart(2, '0'))
      .join('-')
    expect(storeOf().tour.today()).toBe(day)
  })
})
