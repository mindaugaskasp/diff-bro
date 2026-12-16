import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { newIdentityKeys } from '../../../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys.ts'
import { encodePublicKey } from '../../../../src/Modules/Sharing/Infrastructure/PublicKey/encodePublicKey.ts'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openMenu,
  stubOpenDialog,
  test
} from '../../Support/fixtures.ts'

// The trusted-keys twin of #300: a list that no longer parses may still be recovered by hand.
const DAMAGED = '[ { "fingerprint": "aa", "label": "Ana", "sign": "-----BEGIN'

test('a trust store that does not parse is never written over, and the window says so', async () => {
  test.setTimeout(90_000)
  const dir = freshProfileDir()
  const store = join(dir, 'trusted-keys.json')
  writeFileSync(store, DAMAGED)
  const exchange = mkdtempSync(join(tmpdir(), 'diffbro-trust-'))
  const keyPath = join(exchange, 'ben.diffbrokey')
  writeFileSync(keyPath, encodePublicKey({ ...newIdentityKeys().pub, label: 'Ben' }))
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await app.evaluate(({ clipboard }) => {
      clipboard.clear()
    })
    await stubOpenDialog(app, keyPath)
    await openMenu(page, 'Security', 'Trusted Keys', 'Add Trusted Key')
    const add = page.getByRole('dialog', { name: 'Add trusted key' })
    await add.getByRole('button', { name: 'Add', exact: true }).click()
    const added = page.locator('.keys-panel').getByText('Ben', { exact: true })
    const refused = page.getByText('Can’t read the trusted keys, so this key isn’t added.')
    await expect(added.or(refused).first()).toBeVisible()
    expect(readFileSync(store, 'utf8')).toBe(DAMAGED)
    await expect(refused).toBeVisible()
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    rmSync(exchange, { recursive: true, force: true })
  }
})
