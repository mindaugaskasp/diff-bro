import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from '../../../src/Shared/Kernel/z.ts'
import type { RecipientSeed, SealedSpec } from './workerContract.ts'
import type { ProfileFile, SealingPort, SeedKeys } from './workerPorts.ts'

const TrustedKeysSchema = z.array(z.looseObject({ label: z.unknown().optional() }))
const DAY = 24 * 3600_000

interface TrustedKey {
  readonly fingerprint: string
  readonly label: string
  readonly sign: string
  readonly box: string
  readonly email?: string
}

interface KeyChange {
  readonly added: TrustedKey[]
  readonly removed: number
}

// A list that does not parse is refused rather than written over.
function trustedKeysAt(profileFile: ProfileFile): z.infer<typeof TrustedKeysSchema> {
  const path = profileFile('trusted-keys.json')
  if (!existsSync(path)) return []
  const stored: unknown = JSON.parse(readFileSync(path, 'utf-8'))
  const parsed = TrustedKeysSchema.safeParse(stored)
  if (!parsed.success) throw new Error('trusted-keys.json does not parse; it was left as it is')
  return parsed.data
}

const trustedKey = (recipient: RecipientSeed, sealing: SealingPort): TrustedKey => ({
  fingerprint: sealing.fingerprintOf(recipient.pub.sign, recipient.pub.box),
  label: recipient.label,
  sign: recipient.pub.sign,
  box: recipient.pub.box,
  // Omitted rather than null, as the app writes a key with no address.
  ...(recipient.email ? { email: recipient.email } : {})
})

export function replaceSeedKeys(
  profileFile: ProfileFile,
  seed: { readonly recipients: readonly RecipientSeed[]; readonly keyPrefix: string },
  sealing: SealingPort
): KeyChange {
  const existing = trustedKeysAt(profileFile)
  const kept = existing.filter(
    (trusted) => !(typeof trusted.label === 'string' && trusted.label.startsWith(seed.keyPrefix))
  )
  const added = seed.recipients.map((recipient) => trustedKey(recipient, sealing))
  writeFileSync(profileFile('trusted-keys.json'), JSON.stringify([...kept, ...added], null, 2))
  return { added, removed: existing.length - kept.length }
}

export interface ShareRequest {
  readonly dir: string
  readonly specs: readonly SealedSpec[]
  readonly trusted: readonly TrustedKey[]
  readonly identity: SeedKeys
}

export function sealShares(request: ShareRequest, sealing: SealingPort): string[] {
  const sender = { priv: request.identity.priv, fingerprint: request.identity.pub.fingerprint }
  return request.specs.flatMap((spec) => {
    const audience = spec.all ? request.trusted : request.trusted.slice(0, 1)
    if (audience.length === 0) return []
    const sealedAt = Date.now()
    const entry = { name: spec.name, createdAt: sealedAt, expiresAt: sealedAt + DAY }
    const file = sealing.sealEntry({ ...entry, snapshot: spec.snapshot }, sender, audience)
    const path = join(request.dir, sealing.shareFilename(file))
    writeFileSync(path, JSON.stringify(file, null, 2))
    return [path]
  })
}
