import { createPinia, setActivePinia } from 'pinia'
import type { SharingClient } from '../../../../src/Modules/Sharing/Contract/SharingClient'
import { createSharingStore } from '../../../../src/Modules/Sharing/Renderer/createSharingStore'
import type { SharingStore } from '../../../../src/Modules/Sharing/Renderer/SharingStore'
import type {
  ArrivalOutcome,
  SealOutcome,
  SharingVault
} from '../../../../src/Modules/Sharing/Renderer/StorePorts'
import { ok } from '../../../../src/Shared/Kernel/ok'

// What the vault and the desk were asked, in order.
export interface FlowWorld {
  readonly store: SharingStore
  readonly asked: [string, ...unknown[]][]
  readonly notices: string[]
  arrival: ArrivalOutcome
}

const refuseCall = (): never => {
  throw new Error('not part of this test')
}

const client: SharingClient = {
  trustedKeys: () => Promise.resolve(ok([])),
  ownFingerprint: refuseCall,
  ownKeyLabel: refuseCall,
  peekClipboardKey: refuseCall,
  pickKeyFile: refuseCall,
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

function vaultOf(world: Omit<FlowWorld, 'store'>): SharingVault {
  const note = (name: string, ...given: unknown[]): void => void world.asked.push([name, ...given])
  return {
    draftEntry: (draft) => draft,
    entryForShare: (id) => Promise.resolve({ id }),
    share: (id, prints): Promise<SealOutcome> => {
      note('share', id, [...prints])
      return Promise.resolve({ kind: 'closed' })
    },
    shareDraft: refuseCall,
    saveShareTwin: refuseCall,
    recordShare: refuseCall,
    importShared: () => Promise.resolve(world.arrival),
    importSharedFrom: () => Promise.resolve(world.arrival),
    load: (id): Promise<Readonly<Record<string, unknown>>> => {
      note('load', id)
      return Promise.resolve({ id })
    }
  }
}

// A window whose vault answers an import with what the test sets, on an empty desk.
export function openFlowWorld(): FlowWorld {
  setActivePinia(createPinia())
  const recorded: Omit<FlowWorld, 'store'> = {
    asked: [],
    notices: [],
    arrival: { kind: 'refused', code: 'cancelled' }
  }
  const note = (name: string, ...given: unknown[]): void =>
    void recorded.asked.push([name, ...given])
  const store = createSharingStore({
    client,
    vault: vaultOf(recorded),
    mail: { shouldReveal: () => true, compose: refuseCall, emailKey: refuseCall },
    network: { send: refuseCall },
    desk: {
      showNotice: (text): void => void recorded.notices.push(text),
      canSave: () => true,
      hasActive: () => false,
      openSaveDialog: refuseCall,
      markSaved: refuseCall,
      restore: (payload, entryId): void => {
        note('restore', payload, entryId)
      },
      openKeysPanel: refuseCall,
      copyText: refuseCall
    }
  })()
  return Object.assign(recorded, { store })
}
