import type { OfferActions, OnboardingSelf } from './OnboardingStore'

export function offerActions(): OfferActions & ThisType<OnboardingSelf> {
  return {
    // A comparison of one's own ends the core tour at its first step, and
    // takes away the offer of it otherwise.
    noteOwnComparison(): void {
      const { running } = this
      if (running?.id === 'core') {
        if (running.index === 0) this.skip()
        return
      }
      if (!this.offer) return
      this.offer = false
      this.persist()
    },
    dismissDone(): void {
      this.doneCard = null
    },
    setOfferTours(isOn): void {
      this.offerTours = isOn !== false
      this.persist()
    }
  }
}
