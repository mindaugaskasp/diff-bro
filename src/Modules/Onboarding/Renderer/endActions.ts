import { endedTours } from '../Domain/Tour/endedTours'
import type { OnboardingPorts } from './OnboardingPorts'
import type { EndActions, OnboardingSelf } from './OnboardingStore'

export function endActions(ports: OnboardingPorts): EndActions & ThisType<OnboardingSelf> {
  return {
    skip(): void {
      this.endTour('skipped')
    },
    finish(): void {
      const { tour } = this
      this.endTour('done')
      this.doneCard = tour?.doneCard ? tour.id : null
    },
    endTour(outcome): void {
      const id = this.running?.id ?? 'core'
      this.tours = endedTours(this.tours, id, outcome)
      if (id === 'core') this.offer = false
      this.running = null
      ports.window.setFillDates(false)
      this.persist()
    }
  }
}
