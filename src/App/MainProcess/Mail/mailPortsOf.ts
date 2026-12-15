import type { HandoffPorts } from '../../../Modules/Mail/index'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { fieldOf } from '../Legacy/fieldOf'
import type { LegacyMain } from '../Legacy/LegacyMain'

type OwnPorts = Omit<HandoffPorts, 'stageFile' | 'copyPath'>
type Addressees = Awaited<ReturnType<HandoffPorts['addressesFor']>>
type Sealed = Awaited<ReturnType<HandoffPorts['sealAndWrite']>>
type KeyFile = Awaited<ReturnType<HandoffPorts['publicKeyFile']>>

const UNKNOWN_FAILURE = 'failed'

const textOf = (given: unknown): string => (typeof given === 'string' ? given : '')
const codeOf = (answer: unknown): string => textOf(fieldOf(answer, 'error')) || UNKNOWN_FAILURE

function addresseesOf(answer: unknown): Addressees {
  const found: unknown = fieldOf(answer, 'to')
  if (fieldOf(answer, 'ok') !== true || !Array.isArray(found)) {
    const who: unknown = fieldOf(answer, 'who')
    return err({ code: codeOf(answer), who: Array.isArray(who) ? who.map(textOf) : undefined })
  }
  return ok(
    found.map((addressee: unknown) => ({
      label: textOf(fieldOf(addressee, 'label')),
      email: textOf(fieldOf(addressee, 'email'))
    }))
  )
}

function sealedOf(answer: unknown): Sealed {
  const path = fieldOf(answer, 'path')
  if (fieldOf(answer, 'ok') === true && typeof path === 'string') return { kind: 'sealed', path }
  if (fieldOf(answer, 'canceled') === true) return { kind: 'cancelled' }
  return { kind: 'refused', code: codeOf(answer) }
}

function keyFileOf(legacy: LegacyMain, pub: unknown): KeyFile {
  const label = textOf(fieldOf(pub, 'label'))
  const fingerprint = textOf(fieldOf(pub, 'fingerprint'))
  return ok({
    name: legacy.mail.keyFileBasename(label, fingerprint),
    bytes: Buffer.from(legacy.mail.encodePublicKey(pub)),
    label,
    fingerprint
  })
}

type SharingPorts = Pick<OwnPorts, 'addressesFor' | 'sealAndWrite' | 'publicKeyFile'>
type ShellPorts = Pick<OwnPorts, 'isSafeMailtoUrl' | 'isConfirmed' | 'openExternal' | 'revealFile'>

// guardIdentity answers { error } when the identity key cannot be read.
function sharingPortsOf(legacy: LegacyMain): SharingPorts {
  const { mail } = legacy
  return {
    addressesFor: async (fingerprints): Promise<Addressees> =>
      addresseesOf(await mail.addressesFor(fingerprints)),
    sealAndWrite: async (entry, recipientFps): Promise<Sealed> => {
      const seal = async (): Promise<unknown> =>
        mail.sealAndWrite({ entry, recipientFps, identity: await mail.getIdentity() })
      return sealedOf(await mail.guardIdentity(seal)())
    },
    publicKeyFile: async (label): Promise<KeyFile> => {
      const pub = await mail.guardIdentity(async () => mail.pubWithLabel(label))()
      return fieldOf(pub, 'error') === undefined ? keyFileOf(legacy, pub) : err(codeOf(pub))
    }
  }
}

function shellPortsOf({ mail }: LegacyMain): ShellPorts {
  return {
    isSafeMailtoUrl: (url, isUnaddressedAllowed) =>
      mail.isSafeMailtoUrl(url, { allowEmptyAddressee: isUnaddressedAllowed }),
    isConfirmed: async (caller, question): Promise<boolean> => {
      const answer = await mail.showMessageBox(mail.windowOf(fieldOf(caller, 'sender')), {
        type: 'question',
        buttons: [question.confirmLabel, question.cancelLabel],
        defaultId: 0,
        cancelId: 1,
        message: question.message,
        detail: question.detail
      })
      return fieldOf(answer, 'response') === 0
    },
    openExternal: async (url) => mail.openExternal(url),
    revealFile: (path): void => {
      mail.showItemInFolder(path)
    }
  }
}

// Sharing still owns the trust store, the sealer and the identity key, and the
// App shell the link policy: each is adapted here to what the Mail module asks.
export function mailPortsOf(legacy: LegacyMain): OwnPorts {
  return { ...sharingPortsOf(legacy), ...shellPortsOf(legacy), translate: legacy.translate }
}
