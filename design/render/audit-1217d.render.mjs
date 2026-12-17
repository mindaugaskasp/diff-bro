import {
  test as baseTest,
  freshProfileDir,
  showPanel,
  openViewMenu,
  closeViewMenu
} from '../../tests/e2e/Support/fixtures.ts'
import {
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary,
  seedTrustedKeys
} from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, rmSync } from 'node:fs'

// 2026-12-17 fourth design audit: the app as it stands, every surface, dark and light.
const OUT = 'design/render/out/audit-1217d'
const TOOLS = [
  'base64',
  'json',
  'xml',
  'uuid',
  'jwt',
  'epoch',
  'url',
  'lines',
  'hash',
  'regex',
  'patch'
]

const test = baseTest.extend({
  profileDir: async ({ isFreshInstall }, use) => {
    const dir = freshProfileDir({ isFreshInstall })
    if (!isFreshInstall) seedTrustedKeys(dir)
    await use(dir)
    rmSync(dir, { recursive: true, force: true })
  }
})

const setTheme = (page, theme) => inStores(page, `st('settings').setTheme(a)`, theme)

async function shot(page, name, themes = ['dark', 'light']) {
  for (const theme of themes) {
    await setTheme(page, theme)
    await page.waitForTimeout(450)
    await page.screenshot({ path: `${OUT}/${name}-${theme}.png` })
  }
}

async function attempt(name, act) {
  try {
    await act()
  } catch (error) {
    console.log(`SKIPPED ${name}: ${String(error).split('\n')[0]}`)
  }
}

test('audit: seeded library', async ({ page }) => {
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await page.mouse.move(1270, 790)
  await shot(page, '01-home')
  for (const panel of ['diffs', 'snippets', 'tools', 'keys']) {
    await attempt(panel, async () => {
      await showPanel(page, panel)
      await page.mouse.move(1270, 790)
      await shot(page, `02-panel-${panel}`)
    })
  }
  await attempt('row hover', async () => {
    await showPanel(page, 'snippets')
    await page.locator('.snippets-section .row').nth(1).hover()
    await shot(page, '03-row-hover', ['dark'])
    await page.locator('.snippets-section .row').nth(1).click({ button: 'right' })
    await shot(page, '03-row-menu', ['dark'])
    await page.keyboard.press('Escape')
  })
  await attempt('search', async () => {
    await page.locator('.usb-top input[type="search"]').fill('config')
    await shot(page, '03-search', ['dark'])
    await page.locator('.usb-top input[type="search"]').fill('zzzz')
    await shot(page, '03-search-empty', ['dark'])
    await page.locator('.usb-top input[type="search"]').fill('#')
    await shot(page, '03-search-hash', ['dark'])
    await page.locator('.usb-top input[type="search"]').fill('')
    await page.keyboard.press('Escape')
    await page.mouse.click(800, 500)
  })
  await attempt('snippet open', async () => {
    await page.locator('.snippets-section .row').first().click()
    await page.mouse.move(1270, 790)
    await shot(page, '04-snippet-open')
    await page
      .locator('#toolbar-doc-actions')
      .getByRole('button', { name: 'More snippet actions' })
      .click()
    await shot(page, '04-snippet-more', ['dark'])
    await page.keyboard.press('Escape')
  })
  await attempt('snippet new', async () => {
    await page.locator('[data-tour="snippet-new"]').click()
    await page.mouse.move(1270, 790)
    await shot(page, '04-snippet-new')
  })
  const ids = await seedLibrary(page)
  await page.mouse.move(1270, 790)
  await shot(page, '05-comparison')
  await attempt('view menu', async () => {
    await openViewMenu(page)
    await shot(page, '05-view-menu')
    await closeViewMenu(page)
  })
  await attempt('app menu', async () => {
    await page.locator('.menubar button').first().click()
    await shot(page, '05-app-menu', ['dark'])
    await page.keyboard.press('Escape')
  })
  await attempt('palette', async () => {
    await inStores(page, `st('ui').showCommandPalette = true`)
    await shot(page, '06-palette')
    await page.keyboard.type('exp')
    await shot(page, '06-palette-typed', ['dark'])
    await inStores(page, `st('ui').showCommandPalette = false`)
  })
  await attempt('home with comparison', async () => {
    await showPanel(page, 'home')
    await shot(page, '05-comparison-home', ['dark'])
  })
  for (const opener of dialogOpeners(ids)) {
    await attempt(opener.id, async () => {
      await closeEveryDialog(page)
      await opener.open(page)
      await page.waitForTimeout(250)
      const everyTheme = /settings-(appearance|network)|share-diff|trusted-keys|save-diff/.test(
        opener.id
      )
      await shot(page, `10-dlg-${opener.id}`, everyTheme ? ['dark', 'light'] : ['dark'])
    })
  }
  await closeEveryDialog(page)
  for (const tool of TOOLS) {
    await attempt(tool, async () => {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').textTool = a`, tool)
      await page.waitForTimeout(250)
      await shot(page, `20-tool-${tool}`, tool === 'json' ? ['dark', 'light'] : ['dark'])
    })
  }
  await closeEveryDialog(page)
  await page.setViewportSize({ width: 1120, height: 640 })
  await shot(page, '30-min-comparison', ['dark'])
  await attempt('min home', async () => {
    await page
      .locator('.diff-tabs')
      .getByRole('button', { name: 'New comparison', exact: true })
      .click()
    await shot(page, '30-min-start', ['dark'])
  })
})

test.describe('fresh install', () => {
  test.use({ isFreshInstall: true })
  test('audit: empty profile', async ({ page }) => {
    mkdirSync(OUT, { recursive: true })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(1200)
    await shot(page, '40-fresh-launch')
    for (const panel of ['diffs', 'snippets', 'keys']) {
      await attempt(`fresh ${panel}`, async () => {
        await showPanel(page, panel)
        await shot(page, `40-fresh-${panel}`, ['dark'])
      })
    }
  })
})
