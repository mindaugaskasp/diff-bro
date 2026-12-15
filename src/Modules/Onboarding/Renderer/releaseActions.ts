import type { OnboardingPorts } from './OnboardingPorts'
import type { OnboardingSelf, ReleaseActions } from './OnboardingStore'

// The card after an update. Presenting it moves the kept version on, so
// it shows once; Later keeps its tours new, the cross makes them known.
export function releaseActions(ports: OnboardingPorts): ReleaseActions & ThisType<OnboardingSelf> {
  return {
    presentReleases(ids): void {
      this.releaseCard = [...ids]
      this.version = ports.appVersion()
      this.persist()
    },
    laterReleases(): void {
      this.releaseCard = null
    },
    dismissReleases(): void {
      this.known = [...new Set([...this.known, ...(this.releaseCard ?? [])])]
      this.releaseCard = null
      this.persist()
    },
    async showReleaseTour(): Promise<void> {
      const [id] = this.releaseCard ?? []
      this.releaseCard = null
      if (id !== undefined) await this.take(id)
    },
    openReleaseTours(): void {
      this.releaseCard = null
      ports.window.openSettings('tours')
    }
  }
}
