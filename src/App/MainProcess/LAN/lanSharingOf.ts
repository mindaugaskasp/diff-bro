import type { Identity, Sharing, TrustedKey } from '../../../Modules/LAN/index'
import { z } from '../../../Shared/Kernel/z'
import { fieldOf } from '../Legacy/fieldOf'
import type { LegacyLan } from './LegacyLan'

// The whole identity is kept as it was read: Sharing's own code is handed it back.
const IdentitySchema = z.looseObject({
  priv: z.looseObject({ sign: z.string() }),
  pub: z.looseObject({ fingerprint: z.string() })
})

const TrustedSchema = z.looseObject({
  fingerprint: z.string(),
  label: z.string(),
  sign: z.string().optional(),
  box: z.string().optional(),
  addedAt: z.union([z.number(), z.string()]).optional()
})

// What Sharing read is handed back as it was, never rebuilt: the key text
// that travels is written from it, field for field.
function isIdentity(found: unknown): found is Identity {
  return IdentitySchema.safeParse(found).success
}

function isTrustedList(found: unknown): found is TrustedKey[] {
  return z.array(TrustedSchema).safeParse(found).success
}

async function identityOf(lan: LegacyLan): Promise<Identity> {
  const found = await lan.getIdentity()
  if (!isIdentity(found)) throw new Error('the identity key could not be read')
  return found
}

async function trustedKeys(lan: LegacyLan): Promise<TrustedKey[]> {
  const found = await lan.readTrusted()
  return isTrustedList(found) ? found : []
}

async function openedEntry(lan: LegacyLan, sealed: unknown): ReturnType<Sharing['openedEntry']> {
  const identities = await lan.decryptionIdentities()
  const opened = lan.openSealedWith(sealed, identities, await lan.readTrusted())
  if (fieldOf(opened, 'ok') !== true) return null
  const entry = fieldOf(opened, 'entry')
  return { entry, from: String(fieldOf(opened, 'from')), signer: String(fieldOf(opened, 'signer')) }
}

function parsedKey(lan: LegacyLan, text: string): { fp: string; key: unknown } {
  const parsed = lan.parsePairingKey(text)
  return { fp: String(fieldOf(parsed, 'fp')), key: fieldOf(parsed, 'key') }
}

// Sharing's identity, trust store and sealing, as the LAN module asks for them.
export function lanSharingOf(lan: LegacyLan): Sharing {
  return {
    identity: () => identityOf(lan),
    trustedKeys: () => trustedKeys(lan),
    storeTrusted: async (key, fingerprint, label): Promise<void> => {
      await lan.storeTrusted(key, fingerprint, label)
    },
    removeTrusted: async (fingerprint): Promise<void> => {
      await lan.removeTrusted(fingerprint)
    },
    checkedName: async (fingerprint, label): Promise<string | null> => {
      const kept = fieldOf(await lan.checkedTrustedName(fingerprint, label), 'label')
      return typeof kept === 'string' ? kept : null
    },
    pairingKeyText: (identity) => lan.pairingKeyText(identity.pub),
    parsePairingKey: (text) => parsedKey(lan, text),
    sealedEntry: (entry, { priv, pub }, recipients) =>
      lan.sealEntry(entry, { priv, fingerprint: pub.fingerprint }, recipients),
    openedEntry: (sealed) => openedEntry(lan, sealed),
    ttlFault: (entry) => lan.ttlError(entry),
    isSecretSnippet: (snippetId) => lan.isSecretSnippet(snippetId)
  }
}
