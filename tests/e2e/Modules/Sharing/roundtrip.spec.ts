import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  enterPasteMode,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp as launchWithLan,
  openMenu,
  showPanel,
  stubOpenDialog,
  stubSaveDialog,
  test,
  withoutLan
} from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'
import { pickKeyAction } from '../../Support/keyRows.ts'

// The crypto core is unit-tested; these guard the UX wiring across two real identities.

const launchApp = (dir: string): Promise<ElectronApplication> => launchWithLan(withoutLan(dir))

async function openReceived(page: Page): Promise<void> {
  await showPanel(page, 'diffs')
  await page.getByRole('button', { name: /^Received/ }).click()
}

async function exportKey(
  ...[app, page, name, path]: [ElectronApplication, Page, string, string]
): Promise<void> {
  await stubSaveDialog(app, path)
  await openMenu(page, 'Security', 'My Key', 'Share My Public Key')
  const shareDialog = page.getByRole('dialog', { name: 'Share my public key' })
  await shareDialog.getByLabel('Name', { exact: true }).fill(name)
  await shareDialog.getByRole('button', { name: 'Export…' }).click()
  await expect(page.getByText(/public key was saved/i)).toBeVisible()
  await expect(shareDialog).toBeHidden()
}

// Add Trusted Key peeks the clipboard for a copied key; these tests are about the file path.
async function addTrusted(app: ElectronApplication, page: Page, keyPath: string): Promise<void> {
  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
  })
  await stubOpenDialog(app, keyPath)
  await openMenu(page, 'Security', 'Trusted Keys', 'Add Trusted Key')
  const add = page.getByRole('dialog', { name: 'Add trusted key' })
  await expect(add).toBeVisible()
  await add.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.locator('.keys-panel')).toBeVisible()
}

async function tickRecipient(shareDialog: Locator, name: string): Promise<void> {
  const box = shareDialog.locator('.recipient', { hasText: name }).locator('input')
  if (!(await box.isChecked())) await box.check()
}

const isSealedFile = (name: string): boolean => name.endsWith('.diffbro')

function sealedFileIn(dir: string): string {
  const sealed = readdirSync(dir).find(isSealedFile)
  if (sealed === undefined) throw new Error(`no sealed file in ${dir}`)
  return sealed
}

test('two peers exchange keys, share a sealed diff, and import it', async () => {
  test.setTimeout(120_000)
  const exchange = mkdtempSync(join(tmpdir(), 'diffbro-exchange-'))
  const dirA = freshProfileDir()
  const dirB = freshProfileDir()
  const appA = await launchApp(dirA)
  const pageA = await firstReadyPage(appA)
  const appB = await launchApp(dirB)
  const pageB = await firstReadyPage(appB)
  const keyA = join(exchange, 'alice.diffbrokey')
  const keyB = join(exchange, 'bob.diffbrokey')
  try {
    await exportKey(appA, pageA, 'Alice', keyA)
    await exportKey(appB, pageB, 'Bob', keyB)

    await addTrusted(appA, pageA, keyB)
    await addTrusted(appB, pageB, keyA)

    await enterPasteMode(pageA)
    await pageA.getByPlaceholder('Paste or type the original text').fill('release v1')
    await pageA.getByPlaceholder('Paste or type the changed text').fill('release v2')
    await pageA.getByRole('button', { name: 'Compare', exact: true }).click()

    await pageA.getByRole('button', { name: 'Save', exact: true }).click()
    const saveDialog = pageA.getByRole('dialog', { name: 'Save diff' })
    await saveDialog.getByLabel('Name').fill('Shared work')
    await saveDialog.getByRole('button', { name: 'Save', exact: true }).click()

    const row = pageA.locator('.diff', { hasText: 'Shared work' })
    await expect(row).toBeVisible()
    await stubSaveDialog(appA, join(exchange, 'sealed-placeholder'))
    await row.hover()
    await row.getByRole('button', { name: 'Share as sealed file' }).click()
    const shareDialog = pageA.getByRole('dialog', { name: 'Share diff' })
    await expect(shareDialog).toBeVisible()
    await shareDialog.getByRole('button', { name: 'Create file' }).click()
    await expect(pageA.getByText(/Sealed shared diff/i)).toBeVisible()

    // The sealed file has a forced, hashed name.
    const sealed = readdirSync(exchange).find(isSealedFile)
    expect(sealed).toBeTruthy()

    await openReceived(pageB)
    const external = pageB.locator('.sidebar-section[data-section="external"]')
    const externalHelp = external.locator('.empty-note')
    await expect(externalHelp).toBeVisible()
    await stubOpenDialog(appB, join(exchange, sealedFileIn(exchange)))
    await pageB.getByRole('button', { name: /Import a shared diff/ }).click()
    // Nothing on screen, so the import opens the diff straight away.
    await expect(pageB.getByText(/Opened "Shared work" from Alice/)).toBeVisible()
    await expect(external.getByText('Shared work')).toBeVisible()
    await expect(externalHelp).toBeHidden()

    // Open, it still says whose it is and how long it has; your own says neither.
    const sender = pageB.locator('.status-band [data-testid="received-sender"]')
    await expect(sender).toHaveText(/^from Alice\s*·\s*\d+[hm] left$/)
    await expect(sender.locator('.trust-mark')).toHaveAttribute('data-tip', /^Verified/)
    await expect(pageA.locator('.status-band')).toBeVisible()
    await expect(pageA.getByTestId('received-sender')).toHaveCount(0)
    const [ownSteps, receivedSteps] = await Promise.all([
      boxOf(pageA.locator('.status-band .change-steps')),
      boxOf(pageB.locator('.status-band .change-steps'))
    ])
    expect(receivedSteps).toEqual(ownSteps)

    await showPanel(pageA, 'keys')
    const keysPanel = pageA.locator('.keys-panel')
    await expect(keysPanel.getByText('Bob', { exact: true })).toBeVisible()
    await pickKeyAction(pageA, keysPanel.locator('li.key'), 'Rename')
    await keysPanel.locator('input.inline-edit').fill('Bob — laptop')
    await keysPanel.locator('input.inline-edit').press('Enter')
    await expect(keysPanel.getByText('Bob — laptop')).toBeVisible()
    await pickKeyAction(pageA, keysPanel.locator('li.key'), 'Remove…')
    const confirm = pageA.getByRole('dialog', { name: 'Remove trusted key?' })
    await expect(confirm).toBeVisible()
    await confirm.getByRole('button', { name: 'Remove' }).click()
    await expect(keysPanel.getByRole('heading', { name: 'Share diffs with someone' })).toBeVisible()
  } finally {
    await appA.close()
    await appB.close()
    rmSync(dirA, { recursive: true, force: true })
    rmSync(dirB, { recursive: true, force: true })
    rmSync(exchange, { recursive: true, force: true })
  }
})

test('adding your own key is refused', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-ownkey-'))
  const keyPath = join(dir, 'me.diffbrokey')
  try {
    await stubSaveDialog(app, keyPath)
    await openMenu(page, 'Security', 'My Key', 'Share My Public Key')
    const shareDialog = page.getByRole('dialog', { name: 'Share my public key' })
    await shareDialog.getByPlaceholder('e.g. Alice — laptop').fill('Me')
    await shareDialog.getByRole('button', { name: 'Export…' }).click()
    await expect(page.getByText(/public key was saved/i)).toBeVisible()

    await app.evaluate(({ clipboard }) => {
      clipboard.clear()
    })
    await stubOpenDialog(app, keyPath)
    await openMenu(page, 'Security', 'Trusted Keys', 'Add Trusted Key')
    await expect(page.getByText(/your own public key/i)).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Add trusted key' })).toBeHidden()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a file that is not a public key is rejected', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-badkey-'))
  const bad = join(dir, 'bad.diffbrokey')
  writeFileSync(bad, 'this is not a key')
  try {
    await app.evaluate(({ clipboard }) => {
      clipboard.clear()
    })
    await stubOpenDialog(app, bad)
    await openMenu(page, 'Security', 'Trusted Keys', 'Add Trusted Key')
    await expect(page.getByText(/not a valid public key/i)).toBeVisible()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('one sealed file opens for every recipient it was addressed to', async () => {
  test.setTimeout(180_000)
  const exchange = mkdtempSync(join(tmpdir(), 'diffbro-team-'))
  const dirA = freshProfileDir()
  const dirB = freshProfileDir()
  const dirC = freshProfileDir()
  const appA = await launchApp(dirA)
  const pageA = await firstReadyPage(appA)
  const appB = await launchApp(dirB)
  const pageB = await firstReadyPage(appB)
  const appC = await launchApp(dirC)
  const pageC = await firstReadyPage(appC)
  const keyA = join(exchange, 'alice.diffbrokey')
  const keyB = join(exchange, 'bob.diffbrokey')
  const keyC = join(exchange, 'carol.diffbrokey')
  try {
    await exportKey(appA, pageA, 'Alice', keyA)
    await exportKey(appB, pageB, 'Bob', keyB)
    await exportKey(appC, pageC, 'Carol', keyC)

    // Each recipient trusts Alice too, so they can verify her signature.
    await addTrusted(appA, pageA, keyB)
    await addTrusted(appA, pageA, keyC)
    await addTrusted(appB, pageB, keyA)
    await addTrusted(appC, pageC, keyA)

    await enterPasteMode(pageA)
    await pageA.getByPlaceholder('Paste or type the original text').fill('team before')
    await pageA.getByPlaceholder('Paste or type the changed text').fill('team after')
    await pageA.getByRole('button', { name: 'Compare', exact: true }).click()
    await pageA.getByRole('button', { name: 'Save', exact: true }).click()
    const saveDialog = pageA.getByRole('dialog', { name: 'Save diff' })
    await saveDialog.getByLabel('Name').fill('Team review')
    await saveDialog.getByRole('button', { name: 'Save', exact: true }).click()

    const row = pageA.locator('.diff', { hasText: 'Team review' })
    await stubSaveDialog(appA, join(exchange, 'sealed-placeholder'))
    await row.hover()
    await row.getByRole('button', { name: 'Share as sealed file' }).click()
    const shareDialog = pageA.getByRole('dialog', { name: 'Share diff' })

    for (const name of ['Bob', 'Carol']) await tickRecipient(shareDialog, name)
    await expect(shareDialog.locator('.picked .chip')).toHaveCount(2)
    await shareDialog.getByRole('button', { name: 'Create file' }).click()
    await expect(pageA.getByText(/Sealed shared diff/i)).toBeVisible()

    const sealed = readdirSync(exchange).filter(isSealedFile)
    expect(sealed).toHaveLength(1)

    const recipients: readonly (readonly [ElectronApplication, Page])[] = [
      [appB, pageB],
      [appC, pageC]
    ]
    for (const [recipientApp, recipientPage] of recipients) {
      await stubOpenDialog(recipientApp, join(exchange, sealedFileIn(exchange)))
      await openReceived(recipientPage)
      await recipientPage.getByRole('button', { name: /Import a shared diff/ }).click()
      await expect(recipientPage.getByText(/Opened "Team review" from Alice/)).toBeVisible()
    }
  } finally {
    await appA.close()
    await appB.close()
    await appC.close()
    for (const dir of [dirA, dirB, dirC, exchange]) rmSync(dir, { recursive: true, force: true })
  }
})
