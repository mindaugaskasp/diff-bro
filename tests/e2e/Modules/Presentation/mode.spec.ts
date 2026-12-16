import type { Locator, Page } from '@playwright/test'
import { expect, showPanel, test } from '../../Support/fixtures.ts'

async function loadDiff(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Paste mode' }).click()
  await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo\nthree')
  await page.getByPlaceholder('Paste or type the changed text').fill('one\ntwo CHANGED\nthree')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByText('What are you comparing?')).toBeHidden()
}

interface Chrome {
  readonly toolbar: Locator
  readonly sidebar: Locator
  readonly tabs: Locator
}

const chrome = (page: Page): Chrome => ({
  toolbar: page.locator('.topbar'),
  sidebar: page.locator('.saved'),
  tabs: page.locator('.diff-tabs')
})

test('presentation mode hides every other surface and Escape brings them back', async ({
  page
}) => {
  await loadDiff(page)
  const { toolbar, sidebar, tabs } = chrome(page)
  await expect(toolbar).toBeVisible()
  await expect(sidebar).toBeVisible()

  await page.getByTestId('toolbar-present').click()

  await expect(toolbar).toBeHidden()
  await expect(sidebar).toBeHidden()
  await expect(tabs).toBeHidden()
  const diff = page.locator('.content')
  await expect(diff).toBeVisible()
  const { paneLeft, winWidth } = await page.evaluate(() => {
    const pane = document.querySelector('.pane')
    if (pane === null) throw new Error('no pane on screen')
    return {
      paneLeft: Math.round(pane.getBoundingClientRect().left),
      winWidth: window.innerWidth
    }
  })
  expect(paneLeft).toBe(0)
  expect(
    await page.evaluate(() => {
      const pane = document.querySelector('.pane')
      if (pane === null) throw new Error('no pane on screen')
      return Math.round(pane.getBoundingClientRect().width)
    })
  ).toBe(winWidth)

  await page.keyboard.press('Escape')
  await expect(toolbar).toBeVisible()
  await expect(sidebar).toBeVisible()
  await expect(diff).toBeVisible()
})

test('the presentation button is not offered with nothing to present', async ({ page }) => {
  await expect(page.getByTestId('toolbar-present')).toHaveCount(0)
})

// The full-screen pair is untyped on window.api: the renderer reaches it through bridgeFunction.
const callBridge = (page: Page, name: string, given: readonly unknown[]): Promise<unknown> =>
  page.evaluate(
    async ({ member, args }): Promise<unknown> => {
      const bridged: unknown = Reflect.get(window.api, member)
      if (typeof bridged !== 'function') throw new Error(`window.api has no ${member}`)
      return Promise.resolve(Reflect.apply(bridged, window.api, args))
    },
    { member: name, args: given }
  )

// Escape's precedence over a dialog is proved in usePresentationKeys.test.ts:
// with the chrome hidden there is no clickable way to raise one here.

// The fixture's windows are hidden, so only the preload round-trip is asserted, not the state.
test('the window full-screen state is readable and settable from the renderer', async ({
  page
}) => {
  const before = await callBridge(page, 'isFullScreen', [])
  expect(typeof before).toBe('boolean')
  const after = await callBridge(page, 'setFullScreen', [false])
  expect(typeof after).toBe('boolean')
})

const exitButton = (page: Page): Locator =>
  page.getByRole('button', { name: 'Exit presentation mode' })

test('presenting shows only the comparison, with an Exit button that leaves', async ({ page }) => {
  await loadDiff(page)
  await page.getByTestId('toolbar-present').click()
  await expect(page.locator('.topbar')).toBeHidden()
  const exit = exitButton(page)
  await expect(exit).toBeVisible()
  await exit.click()
  await expect(page.locator('.topbar')).toBeVisible()
  await expect(exit).toHaveCount(0)
})

test('presenting a comparison hides its pane labels', async ({ page }) => {
  await loadDiff(page)
  await expect(page.locator('.pane-label').first()).toBeVisible()
  await page.getByTestId('toolbar-present').click()
  await expect(exitButton(page)).toBeVisible()
  await expect(page.locator('.pane-label').first()).toBeHidden()
})

test('a snippet tab can be presented: its content only', async ({ page }) => {
  await showPanel(page, 'snippets')
  await page.locator('li.row', { hasText: 'Example — Claude review' }).first().click()
  const doc = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(doc).toBeVisible()

  const present = page.getByTestId('toolbar-present')
  await expect(present).toBeEnabled()
  await present.click()

  await expect(page.locator('.topbar')).toBeHidden()
  await expect(page.locator('.diff-tabs')).toBeHidden()
  await expect(doc.locator('.doc-head')).toBeHidden()
  await expect(doc.locator('.editor-status')).toBeHidden()
  await expect(doc.locator('.monaco-editor')).toBeVisible()
  await expect(exitButton(page)).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(doc.locator('.doc-head')).toBeVisible()
})
