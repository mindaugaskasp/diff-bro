import type { ElectronApplication, Page } from '@playwright/test'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp as launchWithLan,
  openMenu,
  stubOpenDialog,
  stubSaveDialog,
  test,
  withoutLan
} from '../../Support/fixtures.ts'

// The old private key must survive in the profile as decrypt-only; only a launch shows it.

const launchApp = (dir: string): Promise<ElectronApplication> => launchWithLan(withoutLan(dir))

const fingerprintOf = (page: Page): Promise<unknown> =>
  page.evaluate(async () => {
    const answer = await window.api.ownFingerprint({})
    return answer.ok ? answer.value : undefined
  })

const retiredKeyCount = (page: Page): Promise<unknown> =>
  page.evaluate(async () => {
    const answer = await window.api.retiredKeyCount({})
    return answer.ok ? answer.value : undefined
  })

const fieldOf = (holder: unknown, key: string): unknown =>
  typeof holder === 'object' && holder !== null ? Reflect.get(holder, key) : undefined

const isSealedFile = (name: string): boolean => name.endsWith('.diffbro')

// Decoded here rather than through the app, so the test does not lean on the encoder.
function decodedKey(envelope: string): unknown {
  return JSON.parse(Buffer.from(envelope.slice('dbk1:'.length), 'base64').toString())
}

test('replacing the key changes the fingerprint and keeps the old one for reading', async ({
  page
}) => {
  const before = await fingerprintOf(page)
  expect(before).toMatch(/^[0-9a-f]{32}$/)
  expect(await retiredKeyCount(page)).toBe(0)

  await openMenu(page, 'Security', 'My Key', 'Replace My Key')
  const dialog = page.getByRole('dialog', { name: 'Replace my key' })
  await expect(dialog).toBeVisible()

  // The thing people get wrong: this cannot un-send.
  await expect(dialog).toContainText(/cannot take anything back/i)

  await dialog.getByRole('button', { name: 'Replace my key' }).click()
  await expect(dialog).toContainText(/new fingerprint/i)

  const after = await fingerprintOf(page)
  expect(after).toMatch(/^[0-9a-f]{32}$/)
  expect(after).not.toBe(before)
  expect(await retiredKeyCount(page)).toBe(1)
})

test('destroying the retired keys is a second, deliberate step', async ({ page }) => {
  await openMenu(page, 'Security', 'My Key', 'Replace My Key')
  const dialog = page.getByRole('dialog', { name: 'Replace my key' })
  await dialog.getByRole('button', { name: 'Replace my key' }).click()
  await expect(dialog).toContainText(/new fingerprint/i)

  const destroy = dialog.getByRole('button', { name: /Destroy old key/ })
  await expect(destroy).toBeDisabled()
  await dialog.getByRole('checkbox').check()
  await expect(destroy).toBeEnabled()
  await destroy.click()

  await expect.poll(() => retiredKeyCount(page)).toBe(0)
})

// The count above only proves a retired file exists; this proves the retired key still
// decrypts. It takes two profiles, because nobody can seal to themselves.
test('a diff sealed before rotation still opens after it', async () => {
  test.setTimeout(120_000)
  const work = mkdtempSync(join(tmpdir(), 'diffbro-rotate-'))
  const bobDir = freshProfileDir()
  const aliceDir = freshProfileDir()

  try {
    let bob = await launchApp(bobDir)
    let bobPage = await firstReadyPage(bob)
    await bobPage.evaluate(() => window.api.copyKey({ label: 'Bob' }))
    const envelope = await bob.evaluate(({ clipboard }) => clipboard.readText())
    expect(envelope).toMatch(/^dbk1:/)
    const bobKey = decodedKey(envelope)
    await bob.close()

    const alice = await launchApp(aliceDir)
    const alicePage = await firstReadyPage(alice)
    const fingerprint = await alicePage.evaluate(async (key) => {
      const answer = await window.api.trustKey({ key, label: 'Bob' })
      return answer.ok ? answer.value.fingerprint : undefined
    }, bobKey)
    expect(fingerprint).toMatch(/^[0-9a-f]{32}$/)

    await alicePage.getByRole('button', { name: 'Paste mode' }).click()
    await alicePage.getByPlaceholder('Paste or type the original text').fill('before rotation')
    await alicePage.getByPlaceholder('Paste or type the changed text').fill('after rotation')
    await alicePage.getByRole('button', { name: 'Compare', exact: true }).click()
    await alicePage.getByRole('button', { name: 'Save', exact: true }).click()
    const save = alicePage.getByRole('dialog', { name: 'Save diff' })
    await save.getByLabel('Name', { exact: true }).fill('Sealed before rotation')
    await save.getByRole('button', { name: 'Save', exact: true }).click()

    // The save dialog picks only the folder: the export names the file by its ciphertext hash.
    await stubSaveDialog(alice, join(work, 'ignored.diffbro'))
    const row = alicePage.locator('li.diff', { hasText: 'Sealed before rotation' })
    await expect(row).toBeVisible()
    await row.hover()
    await row.getByRole('button', { name: 'Share as sealed file' }).click()
    const picker = alicePage.getByRole('dialog', { name: 'Share diff' })
    await picker.locator('.recipient', { hasText: 'Bob' }).locator('input[type=checkbox]').check()
    await picker.getByRole('button', { name: 'Create file' }).click()
    await expect(picker).toHaveCount(0)
    await expect
      .poll(() => readdirSync(work).filter(isSealedFile).length, {
        message: 'Alice must have written a sealed file'
      })
      .toBe(1)
    const sealedName = readdirSync(work).find(isSealedFile)
    if (sealedName === undefined) throw new Error('no sealed file was written')
    const sealed = join(work, sealedName)

    // Without trusting Alice the import stops at unknown-signer, hiding whether decrypt worked.
    await alicePage.evaluate(() => window.api.copyKey({ label: 'Alice' }))
    const aliceEnvelope = await alice.evaluate(({ clipboard }) => clipboard.readText())
    const aliceKey = decodedKey(aliceEnvelope)
    await alice.close()

    bob = await launchApp(bobDir)
    bobPage = await firstReadyPage(bob)
    const beforeFingerprint = await fingerprintOf(bobPage)

    await openMenu(bobPage, 'Security', 'My Key', 'Replace My Key')
    const dialog = bobPage.getByRole('dialog', { name: 'Replace my key' })
    await dialog.getByRole('button', { name: 'Replace my key' }).click()
    await expect(dialog).toContainText(/new fingerprint/i)
    await bobPage.keyboard.press('Escape')
    expect(await fingerprintOf(bobPage)).not.toBe(beforeFingerprint)

    await bobPage.evaluate(async (key) => window.api.trustKey({ key, label: 'Alice' }), aliceKey)

    await stubOpenDialog(bob, [sealed])
    const opened = await bobPage.evaluate(() => window.api.importDiff({}))
    const refusal = opened.ok ? undefined : fieldOf(opened.error, 'code')
    expect(opened.ok, `rotation orphaned the diff: ${String(refusal)}`).toBe(true)
    if (!opened.ok) throw new Error('the sealed diff did not open')
    expect(fieldOf(opened.value.entry, 'name')).toContain('Sealed before rotation')
    await bob.close()
  } finally {
    rmSync(work, { recursive: true, force: true })
    rmSync(bobDir, { recursive: true, force: true })
    rmSync(aliceDir, { recursive: true, force: true })
  }
})
