import { settledReleases } from '../Domain/Release/settledReleases'
import { storedOnboarding } from '../Domain/Progress/storedOnboarding'
import type { OnboardingPorts } from './OnboardingPorts'
import type { OnboardingSelf, TourActions } from './OnboardingStore'

export function tourActions(ports: OnboardingPorts): TourActions & ThisType<OnboardingSelf> {
  return {
    init(): void {
      const settled = settledReleases(this, this.registry, ports.appVersion())
      const hasMoved =
        settled.version !== this.version || settled.known.length !== this.known.length
      Object.assign(this, settled)
      if (!this.current || hasMoved) this.persist()
    },
    persist(): void {
      ports.progress.store(JSON.stringify(storedOnboarding(this)))
      this.current = true
    },
    start(id): void {
      Object.assign(this, {
        running: { id, index: 0, tabId: null },
        sample: null,
        sampleEntryId: null,
        examples: null,
        snippetId: null,
        doneCard: null
      })
      ports.window.setFillDates(id === 'snippets')
    }
  }
}
