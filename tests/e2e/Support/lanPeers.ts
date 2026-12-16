import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  closeSettings,
  docActions,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openNewSnippet,
  openSettingsPage
} from './fixtures.ts'
import { typeInEditor } from './monaco.ts'

export interface Peer {
  readonly dir: string
  readonly app: ElectronApplication
  readonly page: Page
  readonly name: string
}

// Unique per run: parallel workers share the network, and each starts its own Ana and Ben.
const RUN = Math.random().toString(36).slice(2, 7)

export async function startPeer(given: string): Promise<Peer> {
  const name = `${given} ${RUN}${Math.random().toString(36).slice(2, 4)}`
  const dir = freshProfileDir({ hasLan: true })
  const app = await launchApp(dir)
  const page = await firstReadyPage(app)
  await page.evaluate((named) => window.api.updateSharing({ name: named }), name)
  return { dir, app, page, name }
}

export async function typeCode(
  adder: Peer,
  holder: Peer
): Promise<{ waiting: Locator; confirming: Locator }> {
  const shown = holder.page.getByRole('dialog', { name: `${adder.name} wants to add you` })
  const code = (await shown.getByTestId('lan-code').innerText()).replace(/\W/g, '').slice(0, 6)
  const adding = adder.page.getByRole('dialog', { name: `Add ${holder.name}` })
  await adding.getByTestId('lan-code-input').fill(code)
  await adding.getByRole('button', { name: 'Add', exact: true }).click()
  const waiting = adder.page.getByRole('dialog', { name: `Waiting for ${holder.name}` })
  const confirming = holder.page.getByRole('dialog', { name: `Add ${adder.name}?` })
  await expect(waiting).toBeVisible()
  const confirm = await confirming.getByTestId('lan-confirm-code').innerText()
  await expect(waiting.getByTestId('lan-confirm-code')).toHaveText(confirm)
  return { waiting, confirming }
}

export async function confirmAdd(adder: Peer, holder: Peer): Promise<void> {
  const { waiting, confirming } = await typeCode(adder, holder)
  await confirming.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(waiting).toBeHidden()
  await expect(holder.page.getByText(`Added ${adder.name}`)).toBeVisible()
}

export async function addPeer(adder: Peer, holder: Peer): Promise<void> {
  const settings = await openSettingsPage(adder.page, 'Network')
  const row = settings.locator('.person', { hasText: holder.name })
  await expect(row).toBeVisible({ timeout: 20_000 })
  await row.getByRole('button', { name: 'Add' }).click()
  await confirmAdd(adder, holder)
  await expect(row.getByText('Trusted')).toBeVisible()
  await closeSettings(adder.page)
}

export async function pairBoth(): Promise<{ ana: Peer; ben: Peer }> {
  const ana = await startPeer('Ana')
  const ben = await startPeer('Ben')
  await addPeer(ben, ana)
  return { ana, ben }
}

export async function stop(...peers: readonly Peer[]): Promise<void> {
  for (const peer of peers) {
    await peer.app.close()
    rmSync(peer.dir, { recursive: true, force: true })
  }
}

export async function saveSnippet(...[page, name, body]: [Page, string, string]): Promise<void> {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(doc, body)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(doc).toBeHidden()
}

export async function shareDiff(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('before')
  await page.getByPlaceholder('Paste or type the changed text').fill('after')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  const save = page.getByRole('dialog', { name: 'Share diff — step 1 of 2: save it' })
  await save.getByRole('button', { name: 'Next: choose recipient' }).click()
  return page.getByRole('dialog', { name: 'Share diff' })
}
