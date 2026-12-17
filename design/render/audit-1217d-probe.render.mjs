import {
  test as baseTest,
  freshProfileDir,
  showPanel,
  enterPasteMode,
  snippetMoreMenu
} from '../../tests/e2e/Support/fixtures.ts'
import {
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary,
  seedTrustedKeys
} from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'

// 2026-12-17 fourth design audit: the live DOM of each surface a proposal patches.
const OUT = 'design/render/out/audit-1217d/probe'
const test = baseTest.extend({
  profileDir: async ({ isFreshInstall }, use) => {
    const dir = freshProfileDir({ isFreshInstall })
    if (!isFreshInstall) seedTrustedKeys(dir)
    await use(dir)
    rmSync(dir, { recursive: true, force: true })
  }
})
const dump = async (page, name, selector) => {
  const html = await page.evaluate((chosen) => {
    const node = [...document.querySelectorAll(chosen)].at(-1)
    if (!node) return 'NONE'
    const copy = node.cloneNode(true)
    copy.querySelectorAll('svg').forEach((s) => (s.innerHTML = ''))
    copy
      .querySelectorAll('.monaco-editor, .view-lines, .monaco-diff-editor')
      .forEach((s) => (s.innerHTML = ''))
    const box = node.getBoundingClientRect()
    return (
      `<!-- ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} -->\n` +
      copy.outerHTML.replace(/ data-v-[a-z0-9]+=""/g, '').replace(/<!--[^>]*-->/g, '')
    )
  }, selector)
  writeFileSync(`${OUT}/${name}.html`, html)
}
const open = async (page, ids, id) => {
  await closeEveryDialog(page)
  await dialogOpeners(ids)
    .find((opener) => opener.id === id)
    .open(page)
  await page.waitForTimeout(300)
}
const attempt = async (name, act) => {
  try {
    await act()
  } catch (error) {
    console.log(`SKIPPED ${name}: ${String(error).split('\n')[0]}`)
  }
}
const search = (page) => page.locator('.usb-top input[type="search"]')

test('probe', async ({ page }) => {
  test.setTimeout(600_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await dump(page, 'sidebar-home', '.usb-panel')
  for (const panel of ['diffs', 'snippets', 'tools', 'keys']) {
    await showPanel(page, panel)
    await page.waitForTimeout(200)
    await dump(page, `sidebar-${panel}`, '.usb-panel')
    await attempt(`nomatch ${panel}`, async () => {
      await search(page).fill('zzzz')
      await page.waitForTimeout(200)
      await dump(page, `nomatch-${panel}`, '.usb-panel')
      await search(page).fill('')
      await page.keyboard.press('Escape')
      await page.mouse.click(800, 500)
    })
  }
  await showPanel(page, 'home')
  await search(page).fill('zzzz')
  await dump(page, 'nomatch-home', '.usb-panel')
  await search(page).fill('')
  await page.keyboard.press('Escape')
  await page.mouse.click(800, 500)
  await attempt('menus', async () => {
    await page.locator('.menubar > .menu > button').nth(0).click()
    await dump(page, 'menu-file', '.menubar .menu:has(button.active)')
    await page.locator('.menubar > .menu > button').nth(4).hover()
    await page.waitForTimeout(200)
    await dump(page, 'menu-tools', '.menubar .menu:has(button.active)')
    await page.keyboard.press('Escape')
  })
  await attempt('snippet', async () => {
    await showPanel(page, 'snippets')
    await page.locator('.snippets-section .row', { hasText: 'Backfill script' }).first().click()
    await page.waitForTimeout(400)
    await dump(page, 'toolbar-snippet', '.toolbar')
    await page.locator('.diff-tabs .tab').first().click({ button: 'right' })
    await dump(page, 'tab-menu', '.ctx')
    await page.keyboard.press('Escape')
    await snippetMoreMenu(page).click()
    await page.getByRole('menuitem', { name: 'History' }).click()
    await page.waitForTimeout(500)
    await dump(page, 'history', '[role="complementary"]')
  })
  await attempt('paste', async () => {
    await page
      .locator('.diff-tabs')
      .getByRole('button', { name: 'New comparison', exact: true })
      .click()
    await enterPasteMode(page)
    await dump(page, 'paste', '.content')
  })
  const ids = await seedLibrary(page)
  await dump(page, 'toolbar-diff', '.toolbar')
  await attempt('image', async () => {
    await open(page, ids, 'image-export')
    await dump(page, 'image-export', '.dialog')
  })
  for (const pane of ['tours', 'storage', 'claude', 'network', 'shortcuts', 'logs'])
    await attempt(pane, async () => {
      await open(page, ids, `settings-${pane}`)
      await dump(page, `settings-${pane}`, '.settings-pane')
    })
  await attempt('regex', async () => {
    await closeEveryDialog(page)
    await inStores(page, `st('ui').textTool = a`, 'regex')
    await page.waitForTimeout(300)
    await dump(page, 'regex', '.dialog')
  })
  await attempt('share key', async () => {
    await open(page, ids, 'share-key')
    await dump(page, 'share-key', '.dialog')
  })
})
