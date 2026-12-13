import type { OnboardingPorts } from './OnboardingPorts'
import type { OnboardingSelf, TourStarts } from './OnboardingStore'

export function tourStarts(ports: OnboardingPorts): TourStarts & ThisType<OnboardingSelf> {
  return {
    async take(id): Promise<void> {
      if (id === 'core') this.replay()
      else await this.startTour(id)
    },
    replay(): void {
      ports.window.closeSettings()
      ports.window.showStart()
      this.start('core')
    },
    async startTour(id): Promise<void> {
      this.doneCard = null
      const prepared = await ports.prepareTour(id)
      if (!prepared) return
      this.start(id)
      this.examples = prepared.examples ?? null
    },
    async loadSample(): Promise<void> {
      if (!this.running) this.start('core')
      if (this.step?.advanceOn !== 'sample-opened') return
      const sample = await ports.openSample()
      if (!sample) return
      this.sample = sample
      this.noteTourTab(sample.tabId, 'sample-opened')
    }
  }
}
