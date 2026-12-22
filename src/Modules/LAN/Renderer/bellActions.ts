import { t } from '../../../Shared/Ui/Locale/t'
import type { BellActions, Self } from './LanStore'
import type { LanStorePorts } from './LanStorePorts'

type Bell = Pick<BellActions, 'isBellShown' | 'toggleBell' | 'closeBell'>
type Stops = Pick<BellActions, 'askToStop' | 'cancelStop' | 'stopSharing' | 'dismissRevoked'>

// The bell holds what waits, and what was silenced. A request that ended
// stays as a faded row until the bell closes.
function bell(): Bell & ThisType<Self> {
  return {
    isBellShown(): boolean {
      return this.offers.length + this.requests.length > 0 || this.isSilenced()
    },
    toggleBell(): void {
      if (this.isBellOpen) this.closeBell()
      else this.isBellOpen = true
    },
    closeBell(): void {
      this.isBellOpen = false
      this.requests = this.liveRequests()
    }
  }
}

function stops({ client, desk }: LanStorePorts): Stops & ThisType<Self> {
  return {
    askToStop(person): void {
      this.confirmStop = person
    },
    cancelStop(): void {
      this.confirmStop = null
    },
    async stopSharing({ fp: fingerprint, name }): Promise<void> {
      this.confirmStop = null
      const reply = await client.stopSharingWith({ fingerprint })
      if (!reply.ok) return
      await this.loadOffers()
      desk.showNotice(t('lan.stop.done', { name }))
    },
    dismissRevoked(): void {
      this.revokedBy = null
    }
  }
}

export function bellActions(ports: LanStorePorts): BellActions & ThisType<Self> {
  return { ...bell(), ...stops(ports) }
}
