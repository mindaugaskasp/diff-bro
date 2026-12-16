import type { Page } from '@playwright/test'
import { generateKeyPairSync, type KeyObject } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  expect,
  openSettings,
  saveSettings,
  showPanel,
  stubSaveDialog,
  test,
  turnLanOff
} from '../../Support/fixtures.ts'

// The record is written only once a sealed file is on disk, and must reach the store file.

const PEER = 'Peer — laptop'
const PSEUDO: unknown = JSON.parse(
  readFileSync(new URL('../../../../src/Shared/I18n/en-XA.json', import.meta.url), 'utf8')
)

function pseudoLabel(...path: readonly string[]): string {
  const label = path.reduce<unknown>(
    (node, part) =>
      typeof node === 'object' && node !== null ? Reflect.get(node, part) : undefined,
    PSEUDO
  )
  if (typeof label !== 'string') throw new Error(`no en-XA label at ${path.join('.')}`)
  return label
}

// Built here rather than through the app: an independent key shape is worth more than a mirror.
const pem = (key: KeyObject): string => key.export({ type: 'spki', format: 'pem' }).toString()

function peerKey(): { format: string; sign: string; box: string } {
  return {
    format: 'diffbro-key/2',
    sign: pem(generateKeyPairSync('ed25519').publicKey),
    box: pem(generateKeyPairSync('x25519').publicKey)
  }
}

const trustAPeer = (page: Page, label: string): Promise<string | undefined> =>
  page.evaluate(
    async ({ key, label: named }) => {
      const answer = await window.api.trustKey({ key, label: named })
      return answer.ok ? answer.value.fingerprint : undefined
    },
    { key: peerKey(), label }
  )

async function saveAndSeal(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const save = page.getByRole('dialog', { name: 'Save diff' })
  await save.getByLabel('Name', { exact: true }).fill(name)
  await save.getByRole('button', { name: 'Save', exact: true }).click()

  const row = page.locator('li.diff', { hasText: name })
  await expect(row).toBeVisible()
  await row.hover()
  await row.getByRole('button', { name: 'Share as sealed file' }).click()

  const picker = page.getByRole('dialog', { name: 'Share diff' })
  // The row is a <label> round a checkbox: clicking its text alone selected nothing.
  await picker.locator('.recipient', { hasText: PEER }).locator('input[type=checkbox]').check()
  await picker.getByRole('button', { name: 'Create file' }).click()
  await expect(picker).toHaveCount(0)
}

test('removing a trusted key shows what has already been sealed for it', async ({ app, page }) => {
  await turnLanOff(page)
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-sealed-'))
  try {
    const fingerprint = await trustAPeer(page, PEER)
    expect(fingerprint).toMatch(/^[0-9a-f]{32}$/)

    await stubSaveDialog(app, join(dir, 'sealed.diffbro'))
    await saveAndSeal(page, 'E2E exposure')

    await showPanel(page, 'keys')
    const keysPanel = page.locator('.keys-panel')
    await keysPanel.locator('li', { hasText: PEER }).getByRole('button', { name: 'Remove' }).click()

    const confirm = page.getByRole('dialog', { name: 'Remove trusted key?' })
    await expect(confirm).toBeVisible()
    await expect(confirm).toContainText('E2E exposure')
    // Removing the key does not reach a file already sent.
    await expect(confirm).toContainText(/already on the other machine/i)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a cancelled seal leaves no record behind', async ({ app, page }) => {
  await turnLanOff(page)
  await trustAPeer(page, PEER)
  await app.evaluate(({ dialog }) => {
    Object.assign(dialog, { showSaveDialog: async () => Promise.resolve({ canceled: true }) })
  })
  await saveAndSeal(page, 'E2E cancelled')

  await showPanel(page, 'keys')
  const keysPanel = page.locator('.keys-panel')
  await keysPanel.locator('li', { hasText: PEER }).getByRole('button', { name: 'Remove' }).click()

  const confirm = page.getByRole('dialog', { name: 'Remove trusted key?' })
  await expect(confirm).toBeVisible()
  await expect(confirm).not.toContainText('E2E cancelled')
  await expect(confirm).not.toContainText(/have sealed/i)
})

// The button's classes once came from the catalogue, so another language renamed them.
test('the file button keeps its button classes in another language', async ({ page }) => {
  await turnLanOff(page)
  await trustAPeer(page, PEER)
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const save = page.getByRole('dialog', { name: 'Save diff' })
  await save.getByLabel('Name', { exact: true }).fill('other language')
  await save.getByRole('button', { name: 'Save', exact: true }).click()
  const row = page.locator('li.diff', { hasText: 'other language' })
  await expect(row).toBeVisible()

  await openSettings(page)
  await page.getByRole('combobox', { name: 'Language' }).selectOption('en-XA')
  await saveSettings(page)

  await row.hover()
  await row.getByRole('button', { name: pseudoLabel('savedDiffRow', 'shareAsSealedFile') }).click()
  const picker = page.locator('.dialog:has(.picker)')
  await picker.locator('.recipient input[type=checkbox]').check()
  // Nobody picked has an address, so the file button ends the row.
  const fileButton = picker.locator('.dialog-actions button').last()
  await expect(fileButton).toBeEnabled()
  await expect(fileButton).toHaveClass(/(^|\s)btn(\s|$)/)
  await expect(fileButton).toHaveClass(/btn-primary/)
})
