import { type KeyExportOptions, generateKeyPairSync } from 'node:crypto'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fingerprintOf } from '../../../src/Modules/Sharing/Infrastructure/PublicKey/fingerprintOf.ts'

interface KeyLabel {
  readonly label: string
  readonly email?: string
}

const KEY_LABELS: readonly KeyLabel[] = [
  { label: 'Ana — work laptop', email: 'ana.petrauskas@example.com' },
  { label: 'Rūta — design', email: 'ruta@example.com' },
  { label: 'Tomas — build box' },
  ...Array.from({ length: 12 }, (_unused, i) => ({
    label: `Teammate ${String(i + 1).padStart(2, '0')}`,
    email: `teammate${String(i + 1)}@example.com`
  }))
]

const PEM: KeyExportOptions<'pem'> = { type: 'spki', format: 'pem' }

function trustedKey(label: KeyLabel): KeyLabel & Record<'sign' | 'box' | 'fingerprint', string> {
  const sign = generateKeyPairSync('ed25519').publicKey.export(PEM).toString()
  const box = generateKeyPairSync('x25519').publicKey.export(PEM).toString()
  return { ...label, sign, box, fingerprint: fingerprintOf(sign, box) }
}

// The trust store is seeded on disk before launch; an existing user's profile has no offer and no tip.
export function sweepProfile(): string {
  const profileDir = mkdtempSync(join(tmpdir(), 'diffbro-sweep-'))
  const keys = KEY_LABELS.map(trustedKey)
  writeFileSync(join(profileDir, 'trusted-keys.json'), JSON.stringify(keys, null, 2))
  writeFileSync(
    join(profileDir, 'onboarding.json'),
    JSON.stringify({ schema: 2, offerTours: true, tours: {}, offer: false, tips: { on: false } })
  )
  return profileDir
}
