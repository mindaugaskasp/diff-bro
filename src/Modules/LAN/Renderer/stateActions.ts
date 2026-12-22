import { t } from '../../../Shared/Ui/Locale/t'
import { LanStateSchema } from '../Contract/LanStateSchema'
import { isPopupShown } from '../Domain/Notification/isPopupShown'
import { silenceLabelKey } from '../Domain/Notification/silenceLabelKey'
import { clockTime } from './clockTime'
import type { Peer, Self, StateActions } from './LanStore'
import type { LanStorePorts } from './LanStorePorts'

type Readers = Pick<
  StateActions,
  'applyState' | 'isActive' | 'reachable' | 'nearby' | 'isSilenced' | 'silencedUntilText'
>
type Changes = Pick<StateActions, 'init' | 'update' | 'silence'>

function readers(): Readers & ThisType<Self> {
  return {
    // What is not a state is ignored.
    applyState(told): void {
      const state = LanStateSchema.safeParse(told)
      if (state.success) Object.assign(this, state.data, { isLoaded: true })
    },
    isActive(): boolean {
      return this.isEnabled && this.isOnline
    },
    reachable(): Set<string> {
      return new Set(this.isEnabled ? this.peers.map((peer) => peer.fp) : [])
    },
    nearby(): Peer[] {
      return this.isActive() ? this.peers.filter((peer) => !peer.isTrusted) : []
    },
    isSilenced(): boolean {
      return !isPopupShown(this, Date.now())
    },
    silencedUntilText(): string {
      return this.silencedUntil > Date.now() ? clockTime(this.silencedUntil) : ''
    }
  }
}

function listen({ events }: LanStorePorts, store: Self): void {
  events.onChanged((state) => {
    store.applyState(state)
  })
  events.onPairing((view) => {
    store.showPairing(view)
  })
  events.onOfferArrived((offer) => store.offerArrived(offer))
  events.onOffersChanged(() => store.loadOffers())
  events.onRevoked((who) => {
    Object.assign(store, { revokedBy: who })
  })
}

function changes(ports: LanStorePorts): Changes & ThisType<Self> {
  const { client, desk } = ports
  return {
    // Main is listened to once, however often the window asks.
    async init(): Promise<void> {
      if (!this.isWatching) {
        this.isWatching = true
        listen(ports, this)
      }
      const reply = await client.sharingState({})
      if (reply.ok) this.applyState(reply.value)
      await this.loadOffers()
    },
    async update(patch): Promise<void> {
      const reply = await client.updateSharing(patch)
      if (reply.ok) this.applyState(reply.value)
    },
    async silence(choice): Promise<void> {
      this.offerQueue = []
      const reply = await client.silenceSharing({ choice })
      if (reply.ok) this.applyState(reply.value)
      const duration = t(silenceLabelKey(choice))
      const key = choice === 'forever' ? 'lan.silence.offForever' : 'lan.silence.silencedFor'
      desk.showNotice(t(key, { duration }))
    }
  }
}

// What the window knows of sharing. Main holds the truth; this shows what
// main said.
export function stateActions(ports: LanStorePorts): StateActions & ThisType<Self> {
  return { ...readers(), ...changes(ports) }
}
