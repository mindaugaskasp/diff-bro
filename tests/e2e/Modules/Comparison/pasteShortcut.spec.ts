import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, paneLabel, test } from '../../Support/fixtures.ts'

// The whole chain: keydown shortcut → confirm dialog → main-process clipboard read → store.
test('Ctrl/Cmd+V pastes into the empty side of a single loaded file', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-paste-'))
  const leftFile = join(dir, 'left.txt')
  writeFileSync(leftFile, 'line one\nline two\n')
  try {
    await openSide(app, page, 'left', leftFile)
    await expect(paneLabel(page, 'left')).toHaveText('left.txt')

    await page.evaluate(() => window.api.copyText('line one\nCHANGED\nline two\n'))
    await page.keyboard.press('ControlOrMeta+v')

    const dialog = page.getByRole('dialog', { name: 'Paste detected' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Paste', exact: true }).click()

    await expect(paneLabel(page, 'left')).toHaveText('left.txt')
    await expect(paneLabel(page, 'right')).toHaveText('Right (pasted)')
    await expect(page.getByText('CHANGED').first()).toBeVisible()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
