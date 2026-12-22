import { createPinia, setActivePinia } from 'pinia'
import type { SharingClient } from '../../../../src/Modules/Sharing/Contract/SharingClient'
import { createSharingStore } from '../../../../src/Modules/Sharing/Renderer/createSharingStore'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import type { SharingStore } from '../../../../src/Modules/Sharing/Renderer/SharingStore'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

// Main, as the trust and own-key channels answer.
interface Main {
  trusted: Recipient[]
  renameRefusal: 'name-empty' | 'name-too-long' | 'name-taken' | 'unknown' | null
  emailRefusal: 'unknown' | 'bad-email' | null
  ownFingerprint: string | null
  ownLabel: string
  retired: number
  // The fingerprint a rotation answers with, or null when it is refused.
  rotatedTo: string | null
  readonly asked: [string, ...unknown[]][]
}

export interface World {
  readonly store: SharingStore
  readonly main: Main
  readonly notices: string[]
  readonly panels: number[]
  // What was put on the clipboard as text; the next copy fails when told to.
  readonly clipboard: { readonly copied: string[]; isRefusing: boolean }
}

const refuseCall = (): never => {
  throw new Error('not part of this test')
}

function clientOver(main: Main): SharingClient {
  const note = (name: string, ...given: unknown[]): void => void main.asked.push([name, ...given])
  return {
    trustedKeys: () => Promise.resolve(ok([...main.trusted])),
    renameTrusted: ({ fingerprint, label }): ReturnType<SharingClient['renameTrusted']> => {
      note('rename', fingerprint, label)
      const told = { label: String(label), fingerprint: String(fingerprint) }
      return Promise.resolve(main.renameRefusal ? err(main.renameRefusal) : ok(told))
    },
    keepTrustedEmail: ({ fingerprint, email }): ReturnType<SharingClient['keepTrustedEmail']> => {
      note('email', fingerprint, email)
      const told = { fingerprint: String(fingerprint), email: String(email) }
      return Promise.resolve(main.emailRefusal ? err(main.emailRefusal) : ok(told))
    },
    removeTrusted: ({ fingerprint }): ReturnType<SharingClient['removeTrusted']> => {
      note('remove', fingerprint)
      return Promise.resolve(ok(null))
    },
    ownFingerprint: () => Promise.resolve(ok(main.ownFingerprint)),
    ownKeyLabel: () => Promise.resolve(ok(main.ownLabel)),
    retiredKeyCount: () => Promise.resolve(ok(main.retired)),
    rotateKey: (): ReturnType<SharingClient['rotateKey']> => {
      note('rotate')
      const told = { fingerprint: main.rotatedTo ?? '', retired: main.retired + 1 }
      return Promise.resolve(main.rotatedTo === null ? err('identity-unavailable') : ok(told))
    },
    destroyRetiredKeys: (): ReturnType<SharingClient['destroyRetiredKeys']> => {
      note('destroy')
      return Promise.resolve(ok({ destroyed: main.retired }))
    },
    exportKey: refuseCall,
    copyKey: refuseCall,
    pickKeyFile: refuseCall,
    readKeyFile: refuseCall,
    peekClipboardKey: refuseCall,
    trustKey: refuseCall,
    exportDiff: refuseCall,
    importDiff: refuseCall,
    importDiffAt: refuseCall
  }
}

// A window whose store reaches only main's trust and own-key channels.
export function openWorld(): World {
  setActivePinia(createPinia())
  const main: Main = {
    trusted: [],
    renameRefusal: null,
    emailRefusal: null,
    ownFingerprint: 'fp-own',
    ownLabel: 'Ana laptop',
    retired: 0,
    rotatedTo: 'fp-next',
    asked: []
  }
  const notices: string[] = []
  const panels: number[] = []
  const clipboard: World['clipboard'] = { copied: [], isRefusing: false }
  const useStore = createSharingStore({
    client: clientOver(main),
    vault: {
      draftEntry: refuseCall,
      entryForShare: refuseCall,
      share: refuseCall,
      shareDraft: refuseCall,
      saveShareTwin: refuseCall,
      recordShare: refuseCall,
      importShared: refuseCall,
      importSharedFrom: refuseCall,
      load: refuseCall
    },
    mail: { shouldReveal: () => true, compose: refuseCall, emailKey: refuseCall },
    network: { send: refuseCall },
    desk: {
      showNotice: (text): void => void notices.push(text),
      canSave: () => true,
      hasActive: () => false,
      openSaveDialog: refuseCall,
      markSaved: refuseCall,
      restore: refuseCall,
      openKeysPanel: (): void => void panels.push(panels.length),
      copyText: (text): Promise<{ ok: boolean }> => {
        if (!clipboard.isRefusing) clipboard.copied.push(text)
        return Promise.resolve({ ok: !clipboard.isRefusing })
      }
    }
  })
  return { store: useStore(), main, notices, panels, clipboard }
}
