import { SAMPLE_LINE } from '../Domain/Sample/sampleLine'
import type { OnboardingPorts } from './OnboardingPorts'
import type { OnboardingSelf, StepActions } from './OnboardingStore'

export function stepActions(ports: OnboardingPorts): StepActions & ThisType<OnboardingSelf> {
  return {
    advance(event): void {
      const { running, tour } = this
      if (!running || !tour || this.step?.advanceOn !== event) return
      if (running.index < tour.steps.length - 1) running.index += 1
      else this.finish()
    },
    noteTourTab(tabId, event): void {
      const { running } = this
      if (!running || this.step?.advanceOn !== event) return
      running.tabId = tabId
      this.advance(event)
    },
    noteSampleSaved(entryId): void {
      this.sampleEntryId = entryId
      this.advance('sample-saved')
    },
    noteSnippetSaved(id): void {
      this.snippetId = id
      this.advance('snippet-saved')
    },
    fillSample(): void {
      if (this.tourTabId !== null) ports.fillTab(this.tourTabId, SAMPLE_LINE)
    }
  }
}
