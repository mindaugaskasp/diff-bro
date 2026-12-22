import { type Pinia, createPinia, setActivePinia } from 'pinia'
import { reactive, ref } from 'vue'
import type { SharingClient } from '../../../../src/Modules/Sharing/Contract/SharingClient'
import { createSharingStore } from '../../../../src/Modules/Sharing/Renderer/createSharingStore'
import type { Nearby, NearbyPeer } from '../../../../src/Modules/Sharing/Renderer/Nearby'
import type { PickerModel } from '../../../../src/Modules/Sharing/Renderer/PickerModel'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import type { SharingStore } from '../../../../src/Modules/Sharing/Renderer/SharingStore'
import type {
  SealOutcome,
  SharingNetwork
} from '../../../../src/Modules/Sharing/Renderer/StorePorts'
import { useRecipientPicker } from '../../../../src/Modules/Sharing/Renderer/useRecipientPicker'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

// Main, the vault, the mail app and the network, as the share dialog reaches them.
interface Main {
  trusted: Recipient[]
  ownFingerprint: string | null
  readonly asked: [string, ...unknown[]][]
}

export interface FakeNearby extends Nearby {
  isEnabled: boolean
  isOnline: boolean
  pairing: unknown
  lastAdded: { fp: string; isMine: boolean } | null
  peers: NearbyPeer[]
  online: string[]
  readonly added: string[]
}

export interface SealingWorld {
  readonly store: SharingStore
  readonly pinia: Pinia
  readonly main: Main
  readonly notices: string[]
}

const refuseCall = (): never => {
  throw new Error('not part of this test')
}

function clientOver(main: Main): SharingClient {
  const note = (name: string, ...given: unknown[]): void => void main.asked.push([name, ...given])
  return {
    trustedKeys: () => Promise.resolve(ok([...main.trusted])),
    ownFingerprint: () => Promise.resolve(ok(main.ownFingerprint)),
    ownKeyLabel: () => Promise.resolve(ok('Ana laptop')),
    peekClipboardKey: (): ReturnType<SharingClient['peekClipboardKey']> => {
      note('peek')
      return Promise.resolve(err('no-key'))
    },
    pickKeyFile: (): ReturnType<SharingClient['pickKeyFile']> => {
      note('pick')
      return Promise.resolve(err('cancelled'))
    },
    renameTrusted: refuseCall,
    keepTrustedEmail: refuseCall,
    removeTrusted: refuseCall,
    retiredKeyCount: refuseCall,
    rotateKey: refuseCall,
    destroyRetiredKeys: refuseCall,
    exportKey: refuseCall,
    copyKey: refuseCall,
    readKeyFile: refuseCall,
    trustKey: refuseCall,
    exportDiff: refuseCall,
    importDiff: refuseCall,
    importDiffAt: refuseCall
  }
}

function portsOver(main: Main, notices: string[]): Parameters<typeof createSharingStore>[0] {
  const note = (name: string, ...given: unknown[]): void => void main.asked.push([name, ...given])
  return {
    client: clientOver(main),
    vault: {
      draftEntry: refuseCall,
      entryForShare: (id) => Promise.resolve({ id }),
      share: (id, prints): Promise<SealOutcome> => {
        note('seal', id, [...prints])
        return Promise.resolve({ kind: 'closed' })
      },
      shareDraft: refuseCall,
      saveShareTwin: refuseCall,
      recordShare: refuseCall,
      importShared: refuseCall,
      importSharedFrom: refuseCall,
      load: refuseCall
    },
    mail: {
      shouldReveal: () => true,
      compose: ({ recipientFps }): 'opened' => {
        note('mail', [...recipientFps])
        return 'opened'
      },
      emailKey: refuseCall
    },
    network: {
      send: ({ fps }): ReturnType<SharingNetwork['send']> => {
        note('send', [...fps])
        return Promise.resolve(ok({ sent: [], failed: [] }))
      }
    },
    desk: {
      showNotice: (text): void => void notices.push(text),
      canSave: () => true,
      hasActive: () => false,
      openSaveDialog: refuseCall,
      markSaved: refuseCall,
      restore: refuseCall,
      openKeysPanel: refuseCall,
      copyText: refuseCall
    }
  }
}

// A window whose store seals, mails and sends through fakes that note each ask.
export function openSealingWorld(trusted: Recipient[] = []): SealingWorld {
  const pinia = createPinia()
  setActivePinia(pinia)
  const main: Main = {
    trusted,
    ownFingerprint: 'fp-own',
    asked: []
  }
  const notices: string[] = []
  const store = createSharingStore(portsOver(main, notices))()
  return { store, pinia, main, notices }
}

export const ANA: Recipient = { fingerprint: 'fp-ana', label: 'Ana', email: 'ana@example.test' }
export const BEN: Recipient = { fingerprint: 'fp-ben', label: 'Ben', email: null }
export const CARA: Recipient = { fingerprint: 'fp-cara', label: 'Cara', email: 'cara@example.test' }

// A picker over these keys, with these picked in order.
export function pickerOver(keys: Recipient[], picks: readonly Recipient[] = []): PickerModel {
  const picker = useRecipientPicker(ref(keys))
  for (const pick of picks) picker.toggle(pick.fingerprint)
  return picker
}

// The local network as the share dialog reads it: off until a test turns it on.
export function fakeNearby(): FakeNearby {
  const nearby: FakeNearby = reactive({
    isEnabled: false,
    isOnline: true,
    pairing: null,
    lastAdded: null,
    peers: [],
    online: [],
    added: [],
    reachable: (): ReadonlySet<string> => new Set(nearby.online),
    nearby: (): readonly NearbyPeer[] => nearby.peers,
    add: (peer: NearbyPeer): Promise<void> => {
      nearby.added.push(peer.fp)
      return Promise.resolve()
    }
  })
  return nearby
}
