import type { ElectronApplication, Page } from '@playwright/test'
import { expect, paneLabel, test } from '../../Support/fixtures.ts'

async function pasteCompare(...[page, left, right]: [Page, string, string]): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

// A fixed file in place of the native dialog, so a slot click runs the real
// renderer -> IPC -> store.pick path.
async function stubOpenFile(app: ElectronApplication, name: string): Promise<void> {
  await app.evaluate(({ ipcMain }, fileName) => {
    ipcMain.removeHandler('file:open')
    ipcMain.handle('file:open', (_event, request: unknown) => {
      const side: unknown =
        typeof request === 'object' && request !== null ? Reflect.get(request, 'side') : undefined
      return {
        ok: true,
        value: {
          path: `/virtual/${String(side)}-${fileName}`,
          name: fileName,
          content: `content of ${fileName}`
        }
      }
    })
  }, name)
}

test('opening a file over an unsaved comparison warns first, and can replace', async ({
  app,
  page
}) => {
  await pasteCompare(page, 'left body', 'right body')
  await stubOpenFile(app, 'picked.txt')

  await paneLabel(page, 'left').click()

  const dialog = page.getByRole('dialog', { name: 'Replace current comparison?' })
  await expect(dialog).toBeVisible()
  await expect(paneLabel(page, 'left')).toHaveText('Left (pasted)')

  await dialog.getByRole('button', { name: 'Replace anyway' }).click()
  await expect(dialog).toBeHidden()
  await expect(paneLabel(page, 'left')).toHaveText('picked.txt')
})

test('cancelling the overwrite prompt keeps the current comparison', async ({ app, page }) => {
  await pasteCompare(page, 'left body', 'right body')
  await stubOpenFile(app, 'other.txt')

  await paneLabel(page, 'right').click()
  const dialog = page.getByRole('dialog', { name: 'Replace current comparison?' })
  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(paneLabel(page, 'right')).toHaveText('Right (pasted)')
})
