import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ElectronApplication, Page } from '@playwright/test'
import type { OpenDialogReturnValue } from 'electron'

const SHOT_DIR = join(fileURLToPath(new URL('../../..', import.meta.url)), 'docs/screenshots')

export interface ShotSession {
  readonly app: ElectronApplication
  readonly page: Page
  readonly wanted: ReadonlySet<string>
}

interface FilePair {
  readonly before: string
  readonly after: string
}

// Through the ≡ menu, the only in-window menu since #144.
async function pickMenuItem(page: Page, top: string, label: string): Promise<void> {
  await page.locator('.menubar').getByRole('menuitem', { name: top, exact: true }).click()
  await page.locator('.menubar .menu > .dropdown').getByText(label, { exact: true }).click()
}

async function stubOpen(app: ElectronApplication, filePath: string): Promise<void> {
  await app.evaluate(({ dialog }, chosen): void => {
    Object.assign(dialog, {
      showOpenDialog: (): Promise<OpenDialogReturnValue> =>
        Promise.resolve({ canceled: false, filePaths: [chosen] })
    })
  }, filePath)
}

export async function loadPair(session: ShotSession, pair: FilePair): Promise<void> {
  await stubOpen(session.app, pair.before)
  await session.page.locator('.start-tiles .tile', { hasText: 'Two files' }).click()
  await stubOpen(session.app, pair.after)
  await session.page.locator('.wait-slot.open').click()
}

export async function setTheme(page: Page, label: string): Promise<void> {
  await pickMenuItem(page, 'File', 'Settings…')
  const dialog = page.getByRole('dialog', { name: 'Settings', exact: true })
  // By accessible name: the tooltip moved from `title` to `data-tip` once and broke this silently.
  await dialog.getByRole('button', { name: `Use the ${label} theme` }).click()
  const save = dialog.locator(':scope > .dialog-actions .btn-primary')
  if (await save.isEnabled()) await save.click()
  // Settings holds unsaved input, so Escape does not close it.
  await dialog.locator(':scope > .dialog-actions').getByRole('button', { name: 'Cancel' }).click()
  await dialog.waitFor({ state: 'hidden' })
  // The toolbar eases back from its dialog-open state; a shot taken at once looks disabled.
  await page.waitForTimeout(400)
}

export async function newComparison(page: Page): Promise<void> {
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
}

export async function shoot(session: ShotSession, name: string): Promise<void> {
  if (session.wanted.size > 0 && !session.wanted.has(name)) return
  await session.page.screenshot({ path: join(SHOT_DIR, `${name}.png`) })
  console.log(`  → docs/screenshots/${name}.png`)
}
