import { type Pinia, createPinia } from 'pinia'
import type { SharingClient } from '../../../../src/Modules/Sharing/Contract/SharingClient'
import { createSharingStore } from '../../../../src/Modules/Sharing/Renderer/createSharingStore'
import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'
import type { SharingStore } from '../../../../src/Modules/Sharing/Renderer/SharingStore'
import type { SharingMail } from '../../../../src/Modules/Sharing/Renderer/StorePorts'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

type Offered = Awaited<ReturnType<SharingClient['pickKeyFile']>>
type MailOutcome = Awaited<ReturnType<SharingMail['emailKey']>>

export const ANA_OFFER: Offered = ok({
  key: { format: 'diffbro-pub-1', sign: 'sign-ana', box: 'box-ana' },
  fingerprint: 'fp-ana',
  defaultLabel: 'Ana',
  vouchedBy: null
})

// Main, as the key channels answer: only public keys and fingerprints travel.
export interface KeyMain {
  trusted: Recipient[]
  ownFingerprint: string | null
  ownLabel: string
  retired: number
  rotatedTo: string | null
  handoutRefusal: string | null
  trustRefusal: string | null
  mailed: MailOutcome
  clipboard: Offered
  picked: Offered
  gate: Promise<void>
  readonly asked: [string, ...unknown[]][]
}

export interface KeyWorld {
  readonly store: SharingStore
  readonly pinia: Pinia
  readonly main: KeyMain
  readonly notices: string[]
  readonly panels: number[]
  // What was put on the clipboard as text.
  readonly copied: string[]
  // Holds every answer from main until the returned release is called.
  readonly hold: () => () => void
}

const refuseCall = (): never => {
  throw new Error('not part of this test')
}

function ownKeyChannels(main: KeyMain): Partial<SharingClient> {
  return {
    ownFingerprint: () => Promise.resolve(ok(main.ownFingerprint)),
    ownKeyLabel: () => Promise.resolve(ok(main.ownLabel)),
    retiredKeyCount: () => Promise.resolve(ok(main.retired)),
    rotateKey: async (): ReturnType<SharingClient['rotateKey']> => {
      main.asked.push(['rotate'])
      await main.gate
      if (main.rotatedTo === null) return err('identity-unavailable')
      Object.assign(main, { retired: main.retired + 1 })
      return ok({ fingerprint: main.rotatedTo, retired: main.retired })
    },
    destroyRetiredKeys: async (): ReturnType<SharingClient['destroyRetiredKeys']> => {
      main.asked.push(['destroy'])
      await main.gate
      const destroyed = main.retired
      Object.assign(main, { retired: 0 })
      return ok({ destroyed })
    }
  }
}

function handoutChannels(main: KeyMain): Partial<SharingClient> {
  const isHandedOut = async (name: string, label: unknown): Promise<boolean> => {
    main.asked.push([name, label])
    await main.gate
    return main.handoutRefusal === null
  }
  return {
    exportKey: async ({ label }): ReturnType<SharingClient['exportKey']> =>
      (await isHandedOut('export', label))
        ? ok({ path: '/keys/mine.diffbrokey', fingerprint: 'fp-own' })
        : err(String(main.handoutRefusal)),
    copyKey: async ({ label }): ReturnType<SharingClient['copyKey']> =>
      (await isHandedOut('copy', label))
        ? ok({ fingerprint: 'fp-own' })
        : err(String(main.handoutRefusal))
  }
}

function trustChannels(main: KeyMain): Partial<SharingClient> {
  const note = (name: string, ...given: unknown[]): void => void main.asked.push([name, ...given])
  return {
    trustedKeys: () => Promise.resolve(ok([...main.trusted])),
    renameTrusted: ({ fingerprint, label }): ReturnType<SharingClient['renameTrusted']> => {
      note('rename', fingerprint, label)
      return Promise.resolve(ok({ fingerprint: String(fingerprint), label: String(label) }))
    },
    keepTrustedEmail: ({ fingerprint, email }): ReturnType<SharingClient['keepTrustedEmail']> => {
      note('email', fingerprint, email)
      return Promise.resolve(ok({ fingerprint: String(fingerprint), email: String(email) }))
    },
    removeTrusted: ({ fingerprint }): ReturnType<SharingClient['removeTrusted']> => {
      note('remove', fingerprint)
      Object.assign(main, {
        trusted: main.trusted.filter((kept) => kept.fingerprint !== fingerprint)
      })
      return Promise.resolve(ok(null))
    },
    peekClipboardKey: (): ReturnType<SharingClient['peekClipboardKey']> => {
      note('peek')
      return Promise.resolve(main.clipboard)
    },
    pickKeyFile: (): ReturnType<SharingClient['pickKeyFile']> => {
      note('pick')
      return Promise.resolve(main.picked)
    },
    trustKey: async ({ label }): ReturnType<SharingClient['trustKey']> => {
      note('trust', label)
      await main.gate
      if (main.trustRefusal !== null) return err(main.trustRefusal)
      return ok({ fingerprint: 'fp-ana', label: String(label), vouchedBy: null })
    }
  }
}

function clientOver(main: KeyMain): SharingClient {
  return {
    readKeyFile: refuseCall,
    exportDiff: refuseCall,
    importDiff: refuseCall,
    importDiffAt: refuseCall,
    renameTrusted: refuseCall,
    keepTrustedEmail: refuseCall,
    removeTrusted: refuseCall,
    trustedKeys: refuseCall,
    ownFingerprint: refuseCall,
    ownKeyLabel: refuseCall,
    retiredKeyCount: refuseCall,
    rotateKey: refuseCall,
    destroyRetiredKeys: refuseCall,
    exportKey: refuseCall,
    copyKey: refuseCall,
    peekClipboardKey: refuseCall,
    pickKeyFile: refuseCall,
    trustKey: refuseCall,
    ...ownKeyChannels(main),
    ...handoutChannels(main),
    ...trustChannels(main)
  }
}

function openMain(): KeyMain {
  return {
    trusted: [],
    ownFingerprint: 'fp-own',
    ownLabel: 'Ana laptop',
    retired: 0,
    rotatedTo: 'fp-next',
    handoutRefusal: null,
    trustRefusal: null,
    mailed: { kind: 'opened' },
    clipboard: err('no-key'),
    picked: err('cancelled'),
    gate: Promise.resolve(),
    asked: []
  }
}

// A window whose store reaches main's key channels and the mail hand-off.
export function openKeyWorld(changes: Partial<KeyMain> = {}): KeyWorld {
  const main = Object.assign(openMain(), changes)
  const notices: string[] = []
  const panels: number[] = []
  const copied: string[] = []
  const pinia = createPinia()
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
    mail: {
      shouldReveal: () => true,
      compose: refuseCall,
      emailKey: async (label): Promise<MailOutcome> => {
        main.asked.push(['mail', label])
        await main.gate
        return main.mailed
      }
    },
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
        copied.push(text)
        return Promise.resolve({ ok: true })
      }
    }
  })
  const hold = (): (() => void) => {
    const releases: (() => void)[] = []
    main.gate = new Promise<void>((resolve) => {
      releases.push(resolve)
    })
    return (): void => {
      main.gate = Promise.resolve()
      for (const release of releases) release()
    }
  }
  return { store: useStore(pinia), pinia, main, notices, panels, copied, hold }
}
