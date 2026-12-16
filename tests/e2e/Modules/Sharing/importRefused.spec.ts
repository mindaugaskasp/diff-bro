import type { ElectronApplication, Page } from '@playwright/test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { newIdentityKeys } from '../../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys.ts'
import { decodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/decodePublicKey.ts'
import { encodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey.ts'
import { fingerprintOf } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/fingerprintOf.ts'
import { sealEntry } from '../../../../src/Modules/Sharing/Infrastructure/Sealing/sealEntry.ts'
import { shareFilename } from '../../../../src/Modules/Sharing/Infrastructure/Sealing/shareFilename.ts'
import {
  expect,
  openMenu,
  showPanel,
  stubOpenDialog,
  stubSaveDialog,
  test
} from '../../Support/fixtures.ts'

// The refusals are unit-tested against the crypto; these prove each reaches the person,
// and that nothing lands in the library, for a file a peer sent.

const HOUR_MS = 3_600_000
const SENDER = newIdentityKeys()

interface Recipient {
  readonly fingerprint: string
  readonly box: string
}

let exchange = ''
test.beforeEach(() => {
  exchange = mkdtempSync(join(tmpdir(), 'diffbro-refused-'))
})
test.afterEach(() => {
  rmSync(exchange, { recursive: true, force: true })
})

async function ownKey(app: ElectronApplication, page: Page): Promise<Recipient> {
  const path = join(exchange, 'me.diffbrokey')
  await stubSaveDialog(app, path)
  await openMenu(page, 'Security', 'My Key', 'Share My Public Key')
  const shareDialog = page.getByRole('dialog', { name: 'Share my public key' })
  await shareDialog.getByLabel('Name others will see').fill('Me')
  await shareDialog.getByRole('button', { name: /Save to file/ }).click()
  await expect(page.getByText(/public key was saved/i)).toBeVisible()
  const { sign, box } = decodePublicKey(readFileSync(path, 'utf8'))
  return { fingerprint: fingerprintOf(String(sign), String(box)), box: String(box) }
}

async function trustSender(app: ElectronApplication, page: Page): Promise<void> {
  const path = join(exchange, 'alice.diffbrokey')
  writeFileSync(path, encodePublicKey({ ...SENDER.pub, label: 'Alice' }))
  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })
  await stubOpenDialog(app, path)
  await openMenu(page, 'Security', 'Trusted Keys', 'Add Trusted Key')
  const add = page.getByRole('dialog', { name: 'Add trusted key' })
  await add.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.locator('.keys-panel')).toBeVisible()
}

function sealedFor(recipient: Recipient, expiresAt: number): Record<string, unknown> {
  const entry = { name: 'Refused', createdAt: Date.now() - HOUR_MS, expiresAt, snapshot: {} }
  const signer = { priv: SENDER.priv, fingerprint: SENDER.pub.fingerprint }
  return { ...sealEntry(entry, signer, [recipient]) }
}

function writtenSealed(file: Record<string, unknown>): string {
  const path = join(exchange, shareFilename({ ciphertext: file['ciphertext'] }))
  writeFileSync(path, JSON.stringify(file))
  return path
}

async function importShared(app: ElectronApplication, page: Page, path: string): Promise<void> {
  await showPanel(page, 'diffs')
  await page.getByRole('button', { name: /^Received/ }).click()
  await stubOpenDialog(app, path)
  await page.getByRole('button', { name: /Import a shared diff/ }).click()
}

async function expectRefused(page: Page, message: string): Promise<void> {
  await expect(page.getByText(message)).toBeVisible()
  const received = page.locator('.sidebar-section[data-section="external"]')
  await expect(received.getByText('Refused')).toHaveCount(0)
}

test('a diff sealed for another machine is refused as not yours', async ({ app, page }) => {
  await trustSender(app, page)
  const someoneElse = newIdentityKeys().pub
  await importShared(app, page, writtenSealed(sealedFor(someoneElse, Date.now() + HOUR_MS)))
  await expectRefused(
    page,
    'This shared diff is sealed for a different machine — it can only be opened by its addressed recipient.'
  )
})

test('a diff past its expiry is refused as expired', async ({ app, page }) => {
  const mine = await ownKey(app, page)
  await trustSender(app, page)
  await importShared(app, page, writtenSealed(sealedFor(mine, Date.now() - 60_000)))
  await expectRefused(page, 'This shared diff has already expired.')
})

test('a diff whose ciphertext changed on the way is refused as tampered', async ({ app, page }) => {
  const mine = await ownKey(app, page)
  await trustSender(app, page)
  const file = sealedFor(mine, Date.now() + HOUR_MS)
  const ciphertext = String(file['ciphertext'])
  const flipped = `${ciphertext.startsWith('A') ? 'B' : 'A'}${ciphertext.slice(1)}`
  await importShared(app, page, writtenSealed({ ...file, ciphertext: flipped }))
  await expectRefused(
    page,
    'Rejected: the file was modified in transit (or is corrupted) — decryption failed.'
  )
})
