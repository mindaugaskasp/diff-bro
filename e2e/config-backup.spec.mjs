import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  test,
  expect,
  firstReadyPage,
  freshUserDataDir,
  launchApp,
  openSettings,
  openMenu,
  stubSaveDialog,
  stubOpenDialog,
  saveSettings
} from './fixtures.mjs'

// Config backup seals identity keys, trusted hosts, snippets and settings into
// one passphrase-encrypted file; restore applies it back. The crypto is
// unit-tested — this proves the menu → dialog → file round-trip, using a known
// setting (theme) as the observable that survives the trip.
test('backing up then restoring recovers the saved settings', async ({ app, page }) => {
  const backupPath = join(tmpdir(), `diffbro-e2e-cfg-${Date.now()}.diffbroconf`)

  // A distinctive theme to carry through the backup.
  await openSettings(page)
  await page.getByRole('button', { name: 'Use the Neon theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon')
  await saveSettings(page)

  // Back up (save dialog stubbed to a temp file).
  await stubSaveDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  await backup.getByLabel('Passphrase').fill('backup-pass-123')
  await backup.getByRole('button', { name: 'Back up' }).click()
  await expect(page.getByText(/backed up/i)).toBeVisible()

  // Change the theme away from the backed-up value.
  await openMenu(page, 'View', 'Toggle Light/Dark Theme') // neon is dark-ground → light
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  // Restore brings it back.
  await stubOpenDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restore = page.getByRole('dialog', { name: 'Restore configuration' })
  await restore.getByLabel('Passphrase').fill('backup-pass-123')
  await restore.getByRole('button', { name: 'Restore' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon')
})

test('restore rejects a wrong passphrase', async ({ app, page }) => {
  const backupPath = join(tmpdir(), `diffbro-e2e-cfg-wrong-${Date.now()}.diffbroconf`)

  await stubSaveDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  await backup.getByLabel('Passphrase').fill('the-right-one')
  await backup.getByRole('button', { name: 'Back up' }).click()
  await expect(page.getByText(/backed up/i)).toBeVisible()

  await stubOpenDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restore = page.getByRole('dialog', { name: 'Restore configuration' })
  await restore.getByLabel('Passphrase').fill('the-wrong-one')
  await restore.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText(/Wrong passphrase/i)).toBeVisible()
})

// Restoring a backup taken on another machine replaces this install's identity.
// rotateIdentity is careful to keep the outgoing key as decrypt-only precisely
// so unopened diffs still open; restore used to destroy it outright, which is
// the same data loss by a different door. Only a real identity store shows it.
test('restoring an identity retires the outgoing key instead of destroying it', async ({
  app,
  page
}) => {
  const backupPath = join(tmpdir(), `diffbro-e2e-cfg-identity-${Date.now()}.diffbroconf`)
  const fingerprintOf = () => page.evaluate(async () => (await window.api.ownFingerprint({})).value)
  const retiredCount = () => page.evaluate(async () => (await window.api.retiredKeyCount({})).value)

  // Back up identity A, then rotate so the install is on a different identity.
  await stubSaveDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  await backup.getByLabel('Passphrase').fill('identity-pass-123')
  await backup.getByRole('button', { name: 'Back up' }).click()
  await expect(page.getByText(/backed up/i)).toBeVisible()
  const identityA = await fingerprintOf()

  await openMenu(page, 'Security', 'My Key', 'Replace My Key')
  const rotate = page.getByRole('dialog', { name: 'Replace my key' })
  await rotate.getByRole('button', { name: 'Replace my key' }).click()
  await expect(rotate).toContainText(/new fingerprint/i)
  await page.keyboard.press('Escape')

  const identityB = await fingerprintOf()
  expect(identityB).not.toBe(identityA)
  expect(await retiredCount()).toBe(1) // A, retired by the rotation

  // Restoring the backup puts identity A back...
  await stubOpenDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restore = page.getByRole('dialog', { name: 'Restore configuration' })
  await restore.getByLabel('Passphrase').fill('identity-pass-123')
  await restore.getByRole('button', { name: 'Restore' }).click()

  await expect.poll(fingerprintOf).toBe(identityA)
  // ...and B is kept as decrypt-only rather than dropped, so anything sealed to
  // B and not yet imported can still be opened.
  expect(await retiredCount()).toBe(2)
})

const PASSPHRASE = 'backup-pass-123'

async function backUp(page) {
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  await backup.getByLabel('Passphrase').fill(PASSPHRASE)
  await backup.getByRole('button', { name: 'Back up' }).click()
  await expect(page.getByText(/backed up/i)).toBeVisible()
}

async function restore(page) {
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restoring = page.getByRole('dialog', { name: 'Restore configuration' })
  await restoring.getByLabel('Passphrase').fill(PASSPHRASE)
  await restoring.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText(/restored/i)).toBeVisible()
}

async function keepTaggedDiff(page, name, tag) {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(`before ${name}`)
  await page.getByPlaceholder('Paste or type the changed text').fill(`after ${name}`)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByPlaceholder('add a tag…').fill(tag)
  await dialog.getByPlaceholder('add a tag…').press('Enter')
  await dialog.getByRole('checkbox', { name: /Secure/ }).uncheck()
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

// The library's rows are reactive in the renderer; only a real IPC hop refuses a proxy.
test('a backup carries a tagged saved diff, and another install restores it', async ({
  app,
  page
}) => {
  const backupPath = join(tmpdir(), `diffbro-e2e-cfg-diff-${Date.now()}.diffbroconf`)
  const elsewhere = freshUserDataDir()
  await keepTaggedDiff(page, 'E2E kept diff', 'ops')
  await stubSaveDialog(app, backupPath)
  await backUp(page)
  expect(existsSync(backupPath)).toBe(true)

  const other = await launchApp(elsewhere)
  try {
    const otherPage = await firstReadyPage(other)
    await stubOpenDialog(other, backupPath)
    await restore(otherPage)
    const row = otherPage.locator('li.diff', { hasText: 'E2E kept diff' })
    await expect(row).toBeVisible()
    await expect(row.locator('.tag-word')).toHaveText('ops')
  } finally {
    await other.close()
    rmSync(elsewhere, { recursive: true, force: true })
    rmSync(backupPath, { force: true })
  }
})

// The theme is kept apart from the settings file, so a restore that wrote only
// the file showed the theme until the next launch, then lost it.
test('a restored theme is the one the next launch opens with', async () => {
  const dir = freshUserDataDir()
  const backupPath = join(tmpdir(), `diffbro-e2e-cfg-theme-${Date.now()}.diffbroconf`)
  let app = await launchApp(dir)
  try {
    let page = await firstReadyPage(app)
    await openSettings(page)
    await page.getByRole('button', { name: 'Use the Nord theme' }).click()
    await saveSettings(page)
    await stubSaveDialog(app, backupPath)
    await backUp(page)
    await openMenu(page, 'View', 'Toggle Light/Dark Theme')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    await stubOpenDialog(app, backupPath)
    await restore(page)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'nord')
    await app.close()

    app = await launchApp(dir)
    page = await firstReadyPage(app)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'nord')
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
    rmSync(backupPath, { force: true })
  }
})
