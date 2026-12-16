import type { ElectronApplication } from '@playwright/test'
import { expect, openNewSnippet, test } from '../../Support/fixtures.ts'
import { typeInEditor } from '../../Support/monaco.ts'

async function announceUpdate(app: ElectronApplication, version: string): Promise<void> {
  await app.evaluate(({ BrowserWindow }, announced) => {
    for (const win of BrowserWindow.getAllWindows()) win.webContents.send('app:updated', announced)
  }, version)
}

async function stubRelaunch(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ ipcMain }) => {
    Reflect.set(globalThis, 'relaunches', 0)
    ipcMain.removeHandler('app:relaunch')
    ipcMain.handle('app:relaunch', () => {
      const count = Number(Reflect.get(globalThis, 'relaunches'))
      Reflect.set(globalThis, 'relaunches', count + 1)
      return count
    })
  })
}

const relaunches = (app: ElectronApplication): Promise<unknown> =>
  app.evaluate((): unknown => Reflect.get(globalThis, 'relaunches'))

test('a replaced bundle offers a restart onto the new build', async ({ app, page }) => {
  await stubRelaunch(app)
  await announceUpdate(app, '9.9.9')
  const notice = page.locator('.update-notice')
  await expect(notice).toContainText('v9.9.9')

  await notice.getByRole('button', { name: 'Restart' }).click()
  await expect.poll(() => relaunches(app)).toBe(1)
})

test('restart waits for an unsaved snippet', async ({ app, page }) => {
  await stubRelaunch(app)
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await typeInEditor(doc, 'unsaved work')

  await announceUpdate(app, '9.9.9')
  const notice = page.locator('.update-notice')
  await notice.getByRole('button', { name: 'Restart' }).click()
  await expect(notice).toContainText('Save or discard this snippet first')
  await expect(doc).toBeVisible()
  expect(await relaunches(app)).toBe(0)
})

test('the update notice can be dismissed', async ({ app, page }) => {
  await announceUpdate(app, '9.9.9')
  const notice = page.locator('.update-notice')
  await expect(notice).toBeVisible()
  await notice.getByRole('button', { name: 'Dismiss the update notice' }).click()
  await expect(notice).toBeHidden()
})
