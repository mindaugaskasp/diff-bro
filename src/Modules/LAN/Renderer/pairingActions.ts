import { t } from '../../../Shared/Ui/Locale/t'
import type { PairingActions, Self } from './LanStore'
import type { LanDesk } from './LanDesk'
import type { LanStorePorts } from './LanStorePorts'
import type { PairingShown } from './PairingShown'

type Shown = Pick<PairingActions, 'showPairing' | 'showRequest' | 'declineRequest' | 'liveRequests'>
type Starts = Pick<PairingActions, 'add' | 'retryPairing' | 'pasteCode' | 'submitCode'>
type Ends = Pick<PairingActions, 'confirmAdd' | 'cancelPairing' | 'dismissPairing'>

const withoutRequest = (
  requests: readonly PairingShown[],
  id: string | undefined
): PairingShown[] => requests.filter((request) => request.id !== id)

// A request to be added waits under the bell while notifications are
// silenced, and what waits there stays there. The confirm step never does:
// the adder is waiting on it.
function isForBell(store: Self, view: PairingShown): boolean {
  if (view.stage === 'confirm') return false
  const isWaiting = store.requests.some((request) => request.id === view.id)
  const isNew = view.role === 'holder' && view.stage === 'show-code'
  return isWaiting || (isNew && store.isSilenced())
}

function putOnScreen(store: Self, desk: LanDesk, view: PairingShown): void {
  if (view.stage !== 'added') {
    Object.assign(store, { pairing: view })
    return
  }
  const lastAdded = { fp: view.fp, isMine: view.role === 'adder' }
  Object.assign(store, { pairing: null, lastAdded })
  desk.showNotice(t('lan.add.added', { name: view.name }))
}

function shown({ client, desk }: LanStorePorts): Shown & ThisType<Self> {
  return {
    showPairing(view): void {
      const others = withoutRequest(this.requests, view.id)
      if (isForBell(this, view)) {
        this.requests = [...others, view]
        return
      }
      if (view.stage === 'confirm') this.requests = others
      putOnScreen(this, desk, view)
    },
    showRequest(request): void {
      this.requests = withoutRequest(this.requests, request.id)
      this.isBellOpen = false
      this.pairing = request
    },
    declineRequest(request): void {
      this.requests = withoutRequest(this.requests, request.id)
      if (request.id !== undefined) void client.cancelPairing({ id: request.id })
    },
    liveRequests(): PairingShown[] {
      return this.requests.filter((request) => request.stage === 'show-code')
    }
  }
}

function starts({ client }: LanStorePorts): Starts & ThisType<Self> {
  return {
    // The dialog is on screen at once; main says what happens next.
    async add({ fp: fingerprint, name }): Promise<void> {
      const mine = { role: 'adder', fp: fingerprint, name }
      this.pairing = { ...mine, stage: 'connecting' }
      const reply = await client.addPeer({ fingerprint })
      if (!reply.ok) this.pairing = { ...mine, stage: 'connection-lost' }
    },
    async retryPairing(): Promise<void> {
      const person = this.pairing
      this.pairing = null
      if (person) await this.add(person)
    },
    pasteCode: () => client.pastePairingCode({}),
    async submitCode(code): Promise<void> {
      const id = this.pairing?.id
      if (id !== undefined) await client.submitPairingCode({ id, code })
    }
  }
}

function ends({ client }: LanStorePorts): Ends & ThisType<Self> {
  return {
    // Adding waits for main to say added; declining closes at once.
    confirmAdd(isAccepted): void {
      const id = this.pairing?.id
      if (!isAccepted) this.pairing = null
      if (id !== undefined) void client.confirmPairing({ id, isAccepted })
    },
    cancelPairing(): void {
      const id = this.pairing?.id
      this.pairing = null
      if (id !== undefined) void client.cancelPairing({ id })
    },
    dismissPairing(): void {
      this.pairing = null
    }
  }
}

export function pairingActions(ports: LanStorePorts): PairingActions & ThisType<Self> {
  return { ...shown(ports), ...starts(ports), ...ends(ports) }
}
