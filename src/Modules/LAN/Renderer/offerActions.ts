import { t } from '../../../Shared/Ui/Locale/t'
import type { OfferActions, Self } from './LanStore'
import { openReceived } from './openReceived'
import type { LanStorePorts } from './LanStorePorts'
import type { Offer } from './Offer'

type Queue = Pick<
  OfferActions,
  'loadOffers' | 'offerArrived' | 'dismissOffers' | 'currentOffer' | 'forgetReceived'
>
type Answers = Pick<OfferActions, 'declineOffer' | 'openOffer'>

function queue({ client }: LanStorePorts): Queue & ThisType<Self> {
  return {
    // What main no longer holds leaves the queue with it.
    async loadOffers(): Promise<void> {
      const reply = await client.waitingOffers({})
      this.offers = reply.ok ? reply.value : []
      this.offerQueue = this.offerQueue.filter((id) => this.offers.some((offer) => offer.id === id))
    },
    // An arrival pops up, the newest last, unless notifications are silenced.
    async offerArrived(offer): Promise<void> {
      await this.loadOffers()
      if (this.isSilenced()) return
      this.offerQueue = [...this.offerQueue.filter((id) => id !== offer.id), offer.id]
    },
    // Closing a popup declines nothing: it goes, what was sent stays.
    dismissOffers(): void {
      this.offerQueue = []
    },
    currentOffer(): Offer | null {
      return this.offers.find((offer) => offer.id === this.offerQueue[0]) ?? null
    },
    forgetReceived(tabId): void {
      const others = Object.entries(this.received).filter(([id]) => id !== tabId)
      this.received = Object.fromEntries(others)
    }
  }
}

function forget(store: Self, id: string): void {
  Object.assign(store, {
    offers: store.offers.filter((offer) => offer.id !== id),
    offerQueue: store.offerQueue.filter((queued) => queued !== id)
  })
}

function answers({ client, desk }: LanStorePorts): Answers & ThisType<Self> {
  return {
    async declineOffer(id): Promise<void> {
      forget(this, id)
      await client.declineOffer({ id })
    },
    async openOffer(id): Promise<void> {
      forget(this, id)
      this.isBellOpen = false
      const reply = await client.openOffer({ id })
      if (!reply.ok) {
        desk.showNotice(t('lan.items.gone'))
        return
      }
      const { entry, from } = reply.value
      const tabId = openReceived(desk, entry, from)
      if (tabId === null) return
      this.received = { ...this.received, [tabId]: { from, expiresAt: Number(entry['expiresAt']) } }
    }
  }
}

export function offerActions(ports: LanStorePorts): OfferActions & ThisType<Self> {
  return { ...queue(ports), ...answers(ports) }
}
