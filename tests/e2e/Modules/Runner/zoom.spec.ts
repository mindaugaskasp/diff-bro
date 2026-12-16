import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  clickAppMenuItem,
  docActions,
  enablePython,
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  newSnippetButton,
  outputPane,
  PYTHON,
  showPanel,
  test
} from '../../Support/fixtures.ts'

test.skip(PYTHON === null, 'needs python3 on the machine')

const fontPx = (locator: Locator): Promise<number> =>
  locator.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))
const output = (page: Page): Locator => outputPane(page).locator('.run-out')
const paneLevel = (page: Page): Locator =>
  outputPane(page).getByRole('button', { name: /^Reset zoom/ })
const documentLevel = (page: Page): Locator => page.locator('.snippet-doc:visible .es-level')

async function runScript(app: ElectronApplication, page: Page): Promise<Locator> {
  await enablePython(app, page)
  await showPanel(page, 'snippets')
  await newSnippetButton(page).click()
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.locator('.monaco-editor').first().click()
  await app.evaluate(({ clipboard }, text) => {
    clipboard.writeText(text)
  }, '#!/usr/bin/env python3\nprint("hello")')
  await page.keyboard.press('ControlOrMeta+v')
  await expect(doc.locator('.view-lines')).toContainText('python3')
  await docActions(page).getByRole('button', { name: 'Run', exact: true }).click()
  await expect(outputPane(page)).toContainText('Finished')
  return doc
}

async function relaunch(
  profileDir: string,
  act: (app: ElectronApplication, page: Page) => Promise<void>
): Promise<void> {
  const app = await launchApp(profileDir)
  try {
    await act(app, await firstReadyPage(app))
  } finally {
    await app.close()
  }
}

test('the run output zooms on its own while it has focus, and both levels outlive a quit', async () => {
  const profileDir = freshProfileDir()
  let unzoomed = 0
  let zoomed = 0
  try {
    await relaunch(profileDir, async (app, page) => {
      const doc = await runScript(app, page)
      const lines = doc.locator('.view-lines')
      const documentPx = await fontPx(lines)
      unzoomed = await fontPx(output(page))

      await output(page).click()
      await clickAppMenuItem(app, 'Zoom In')
      await clickAppMenuItem(app, 'Zoom In')
      await expect(paneLevel(page)).toHaveText('125%')
      await expect.poll(() => fontPx(output(page))).toBeGreaterThan(unzoomed)
      zoomed = await fontPx(output(page))
      expect(await fontPx(lines)).toBe(documentPx)
      await expect(documentLevel(page)).toHaveText('100%')

      await doc.locator('.monaco-editor').first().click()
      await clickAppMenuItem(app, 'Zoom In')
      await expect(documentLevel(page)).toHaveText('110%')
      await expect.poll(() => fontPx(lines)).toBeGreaterThan(documentPx)
      expect(await fontPx(output(page))).toBe(zoomed)
    })
    await relaunch(profileDir, async (app, page) => {
      await runScript(app, page)
      await expect(documentLevel(page)).toHaveText('110%')
      await expect(paneLevel(page)).toHaveText('125%')
      expect(await fontPx(output(page))).toBe(zoomed)

      await paneLevel(page).click()
      await expect(paneLevel(page)).toHaveText('100%')
      await expect.poll(() => fontPx(output(page))).toBe(unzoomed)
      await expect(documentLevel(page)).toHaveText('110%')
    })
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})
