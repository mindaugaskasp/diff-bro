import type { Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  openMenu,
  test
} from '../../Support/fixtures.ts'

const fileMenuLabels = async (page: Page): Promise<string[]> => {
  await page.locator('.menubar').getByRole('menuitem', { name: 'File', exact: true }).click()
  const labels = await page.locator('.menubar .menu > .dropdown > .item').allTextContents()
  await page.keyboard.press('Escape')
  return labels.map((label) => label.trim())
}

test('File offers no Next or Previous Comparison, and Ctrl+Tab still moves between tabs', async ({
  page
}) => {
  const labels = await fileMenuLabels(page)
  expect(labels.some((label) => /Next Comparison|Previous Comparison/.test(label))).toBe(false)

  const tabs = page.locator('.diff-tabs .tab')
  const newTab = page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
  await newTab.click()
  await newTab.click()
  expect(await tabs.count()).toBeGreaterThanOrEqual(2)
  const activeIndex = (): Promise<number> =>
    tabs.evaluateAll((els) => els.findIndex((element) => element.classList.contains('active')))
  const second = await activeIndex()
  await page.keyboard.press('Control+Tab')
  await expect.poll(activeIndex).not.toBe(second)
  await page.keyboard.press('Control+Shift+Tab')
  await expect.poll(activeIndex).toBe(second)
})

test('File marks with an ellipsis each item that asks for more before it acts', async ({
  page
}) => {
  const labels = await fileMenuLabels(page)
  for (const asking of ['Open Left…', 'Open Right…', 'Open File as Snippet…', 'Save…', 'Share…']) {
    expect(
      labels.some((label) => label.startsWith(asking)),
      asking
    ).toBe(true)
  }
  for (const acting of ['New Comparison', 'New Snippet', 'Close Comparison']) {
    expect(
      labels.some((label) => label.startsWith(`${acting}…`)),
      acting
    ).toBe(false)
  }
})

test('File ▸ Exit quits the app outright', async () => {
  const dir = freshProfileDir()
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    const closed = new Promise<void>((resolve) => {
      app.once('close', () => {
        resolve()
      })
    })
    await openMenu(page, 'File', 'Exit')
    await closed
  } finally {
    await app.close().catch(() => undefined)
    rmSync(dir, { recursive: true, force: true })
  }
})
