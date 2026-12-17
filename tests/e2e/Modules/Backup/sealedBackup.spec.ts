import type { Locator, Page } from '@playwright/test'
import { existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  enterPasteMode,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openMenu,
  openSettings,
  saveSettings,
  stubOpenDialog,
  stubSaveDialog,
  test
} from '../../Support/fixtures.ts'

// The crypto is unit-tested; this proves the menu → dialog → file round-trip, the theme its witness.
// A backup written beside the profile goes when the profile does.
const backupIn = (profileDir: string): string => join(profileDir, 'backup.diffbroconf')

async function typeNewPassphrase(dialog: Locator, passphrase: string): Promise<void> {
  await dialog.getByLabel('Passphrase', { exact: true }).fill(passphrase)
  await dialog.getByLabel('Repeat passphrase', { exact: true }).fill(passphrase)
}

test('a backup passphrase is typed twice before Back up is offered', async ({ page }) => {
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  const backUpNow = backup.getByRole('button', { name: 'Back up', exact: true })
  await expect(backup).toContainText("Keep the passphrase safe — it's the only way to restore.")

  await backup.getByLabel('Passphrase', { exact: true }).fill('backup-pass-123')
  await expect(backUpNow).toBeDisabled()
  await expect(backup.getByRole('alert')).toHaveCount(0)

  await backup.getByLabel('Repeat passphrase', { exact: true }).fill('backup-pass-124')
  await expect(backup.getByRole('alert')).toHaveText("Passphrases don't match")
  await expect(backUpNow).toBeDisabled()

  await backup.getByRole('button', { name: 'Show passphrase' }).click()
  await expect(backup.getByLabel('Passphrase', { exact: true })).toHaveAttribute('type', 'text')
  await expect(backup.getByLabel('Repeat passphrase', { exact: true })).toHaveValue(
    'backup-pass-124'
  )
  await expect(backup.getByLabel('Repeat passphrase', { exact: true })).toHaveAttribute(
    'type',
    'text'
  )

  await backup.getByLabel('Repeat passphrase', { exact: true }).fill('backup-pass-123')
  await expect(backup.getByRole('alert')).toHaveCount(0)
  await expect(backUpNow).toBeEnabled()
})

test('a restore asks for its passphrase once', async ({ page }) => {
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restore = page.getByRole('dialog', { name: 'Restore configuration' })
  await expect(restore.getByLabel('Passphrase', { exact: true })).toBeFocused()
  await expect(restore.getByLabel('Repeat passphrase')).toHaveCount(0)
  await restore.getByLabel('Passphrase', { exact: true }).fill('abc')
  await expect(restore.getByRole('button', { name: 'Restore', exact: true })).toBeEnabled()
})

test('backing up then restoring recovers the saved settings', async ({ app, page, profileDir }) => {
  const backupPath = backupIn(profileDir)

  await openSettings(page)
  await page.getByRole('button', { name: 'Use the Neon theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon')
  await saveSettings(page)

  await stubSaveDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  await typeNewPassphrase(backup, 'backup-pass-123')
  await backup.getByRole('button', { name: 'Back up' }).click()
  await expect(page.getByText(/backed up/i)).toBeVisible()

  // Neon is dark-ground, so the toggle lands on light.
  await openMenu(page, 'View', 'Toggle Light/Dark Theme')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

  await stubOpenDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restore = page.getByRole('dialog', { name: 'Restore configuration' })
  await restore.getByLabel('Passphrase', { exact: true }).fill('backup-pass-123')
  await restore.getByRole('button', { name: 'Restore' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'neon')
})

test('restore rejects a wrong passphrase', async ({ app, page, profileDir }) => {
  const backupPath = backupIn(profileDir)

  await stubSaveDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  await typeNewPassphrase(backup, 'the-right-one')
  await backup.getByRole('button', { name: 'Back up' }).click()
  await expect(page.getByText(/backed up/i)).toBeVisible()

  await stubOpenDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restore = page.getByRole('dialog', { name: 'Restore configuration' })
  await restore.getByLabel('Passphrase', { exact: true }).fill('the-wrong-one')
  await restore.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText(/Wrong passphrase/i)).toBeVisible()
})

// Restore once destroyed the outgoing identity; it must retire it so unopened diffs still open.
test('restoring an identity retires the outgoing key instead of destroying it', async ({
  app,
  page,
  profileDir
}) => {
  const backupPath = backupIn(profileDir)
  const fingerprintOf = (): Promise<string | null | undefined> =>
    page.evaluate(async () => {
      const answer = await window.api.ownFingerprint({})
      return answer.ok ? answer.value : undefined
    })
  const retiredCount = (): Promise<number | undefined> =>
    page.evaluate(async () => {
      const answer = await window.api.retiredKeyCount({})
      return answer.ok ? answer.value : undefined
    })

  await stubSaveDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  await typeNewPassphrase(backup, 'identity-pass-123')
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
  expect(await retiredCount()).toBe(1)

  await stubOpenDialog(app, backupPath)
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restore = page.getByRole('dialog', { name: 'Restore configuration' })
  await restore.getByLabel('Passphrase', { exact: true }).fill('identity-pass-123')
  await restore.getByRole('button', { name: 'Restore' }).click()

  await expect.poll(fingerprintOf).toBe(identityA)
  // B is kept decrypt-only, so anything sealed to it and not yet imported still opens.
  expect(await retiredCount()).toBe(2)
})

const PASSPHRASE = 'backup-pass-123'

async function backUp(page: Page): Promise<void> {
  await openMenu(page, 'Security', 'Configuration', 'Back Up')
  const backup = page.getByRole('dialog', { name: 'Back up configuration' })
  await typeNewPassphrase(backup, PASSPHRASE)
  await backup.getByRole('button', { name: 'Back up' }).click()
  await expect(page.getByText(/backed up/i)).toBeVisible()
}

async function restoreBackup(page: Page): Promise<void> {
  await openMenu(page, 'Security', 'Configuration', 'Restore')
  const restoring = page.getByRole('dialog', { name: 'Restore configuration' })
  await restoring.getByLabel('Passphrase', { exact: true }).fill(PASSPHRASE)
  await restoring.getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByText(/restored/i)).toBeVisible()
}

async function keepTaggedDiff(...[page, name, tag]: [Page, string, string]): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(`before ${name}`)
  await page.getByPlaceholder('Paste or type the changed text').fill(`after ${name}`)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByPlaceholder('add a tag…').fill(tag)
  await dialog.getByPlaceholder('add a tag…').press('Enter')
  await dialog.getByLabel('Keep').selectOption({ label: 'Until I delete it' })
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

// The library's rows are reactive in the renderer; only a real IPC hop refuses a proxy.
test('a backup carries a tagged saved diff, and another install restores it', async ({
  app,
  page
}) => {
  const backupPath = join(tmpdir(), `diffbro-e2e-cfg-diff-${String(Date.now())}.diffbroconf`)
  const elsewhere = freshProfileDir()
  await keepTaggedDiff(page, 'E2E kept diff', 'ops')
  await stubSaveDialog(app, backupPath)
  await backUp(page)
  expect(existsSync(backupPath)).toBe(true)

  const other = await launchApp(elsewhere)
  try {
    const otherPage = await firstReadyPage(other)
    await stubOpenDialog(other, backupPath)
    await restoreBackup(otherPage)
    const underOps = otherPage.locator('.ts-head[data-path="ops"] + .ts-rows > li.diff')
    await expect(underOps.filter({ hasText: 'E2E kept diff' })).toBeVisible()
  } finally {
    await other.close()
    rmSync(elsewhere, { recursive: true, force: true })
    rmSync(backupPath, { force: true })
  }
})

// The theme is kept apart from the settings file; a restore that wrote only the file lost it on relaunch.
test('a restored theme is the one the next launch opens with', async () => {
  const dir = freshProfileDir()
  const backupPath = join(tmpdir(), `diffbro-e2e-cfg-theme-${String(Date.now())}.diffbroconf`)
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
    await restoreBackup(page)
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
