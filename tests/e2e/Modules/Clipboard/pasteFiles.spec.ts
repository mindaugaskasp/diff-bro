import type { ElectronApplication, Page } from '@playwright/test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '../../Support/fixtures.ts'

// A file manager copy carries a file list AND a text flavour of just the names;
// reading only the text once pasted "a.txt\nb.txt" instead of opening the files.
function twoFiles(): { readonly left: string; readonly right: string } {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-clip-'))
  const left = join(dir, 'alpha.txt')
  const right = join(dir, 'beta.txt')
  writeFileSync(left, 'one\ntwo\nthree\n')
  writeFileSync(right, 'one\nTWO\nthree\n')
  return { left, right }
}

// text/uri-list is the flavour X11 uses.
const copyFiles = (app: ElectronApplication, paths: readonly string[]): Promise<void> =>
  app.evaluate(
    ({ clipboard }, uris) => {
      clipboard.clear()
      clipboard.write({ text: uris.map((uri) => uri.split('/').pop()).join('\n') })
      clipboard.writeBuffer('text/uri-list', Buffer.from(`${uris.join('\r\n')}\r\n`))
    },
    paths.map((path) => `file://${path}`)
  )

// Main reads the clipboard's files only after it saw the person's own paste key
// arrive from the OS (before-input-event). Playwright's keys reach the page
// past that, so the test stands in for the OS there, then presses in the page.
const pressPaste = async (app: ElectronApplication, page: Page): Promise<void> => {
  await app.evaluate(({ BrowserWindow }) => {
    const chord = { type: 'keyDown', key: 'v', control: true, meta: true, alt: false }
    for (const open of BrowserWindow.getAllWindows()) {
      open.webContents.emit('before-input-event', {}, chord)
    }
  })
  await page.keyboard.press('ControlOrMeta+v')
}

test('copied files are not read without the person’s own paste key press', async ({
  app,
  page
}) => {
  const { left } = twoFiles()
  await copyFiles(app, [left])
  await page.keyboard.press('ControlOrMeta+v')
  await expect(page.getByRole('dialog', { name: 'Paste detected' })).toBeVisible()
  await expect(page.locator('.pane-labels')).toHaveCount(0)
})

test('pasting two copied files compares them as files, not their names', async ({ app, page }) => {
  const { left, right } = twoFiles()
  await copyFiles(app, [left, right])

  await pressPaste(app, page)

  // Copied files are unambiguous, so no "paste text?" prompt comes first.
  await expect(page.getByRole('dialog', { name: 'Paste detected' })).toBeHidden()

  await expect(page.locator('.pane-labels')).toContainText('alpha.txt')
  await expect(page.locator('.pane-labels')).toContainText('beta.txt')
  await expect(page.getByText('What are you comparing?')).toBeHidden()
})

test('pasting one copied file fills the first free side', async ({ app, page }) => {
  const { left } = twoFiles()
  await copyFiles(app, [left])

  await pressPaste(app, page)

  await expect(page.getByRole('dialog', { name: 'Paste detected' })).toBeHidden()
  await expect(page.locator('.pane-labels')).toContainText('alpha.txt')
})

test('pasting plain text still enters paste mode', async ({ app, page }) => {
  await app.evaluate(({ clipboard }) => {
    clipboard.clear()
    clipboard.writeText('just some text')
  })
  await page.keyboard.press('ControlOrMeta+v')
  const confirm = page.getByRole('dialog', { name: 'Paste detected' })
  if (await confirm.isVisible().catch(() => false)) {
    await confirm
      .getByRole('button', { name: /paste|compare|yes/i })
      .first()
      .click()
  }
  await expect(page.getByPlaceholder('Paste or type the original text')).toHaveValue(
    'just some text'
  )
})
