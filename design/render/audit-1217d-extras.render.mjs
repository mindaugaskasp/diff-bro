import {
  test,
  showPanel,
  openSide,
  openViewMenu,
  closeViewMenu,
  openNewSnippet,
  docActions
} from '../../tests/e2e/Support/fixtures.ts'
import { inStores } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 2026-12-17 fourth design audit: the surfaces the first capture left out.
const OUT = 'design/render/out/audit-1217d'

const setTheme = (page, theme) => inStores(page, `st('settings').setTheme(a)`, theme)

async function shot(page, name, themes = ['dark', 'light'], target = page) {
  for (const theme of themes) {
    await setTheme(page, theme)
    await target.waitForTimeout(450)
    await target.screenshot({ path: `${OUT}/${name}-${theme}.png` })
  }
}

async function attempt(name, act) {
  try {
    await act()
  } catch (error) {
    console.log(`SKIPPED ${name}: ${String(error).split('\n')[0]}`)
  }
}

const pair = (ext, left, right) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
  const paths = [join(dir, `before.${ext}`), join(dir, `after.${ext}`)]
  writeFileSync(paths[0], left)
  writeFileSync(paths[1], right)
  return paths
}

const JSON_LEFT = JSON.stringify(
  {
    name: 'api',
    version: '1.4.0',
    port: 8080,
    hosts: ['a', 'b'],
    flags: { cache: true, trace: false }
  },
  null,
  2
)
const JSON_RIGHT = JSON.stringify(
  {
    name: 'api',
    version: '1.5.0',
    port: 8443,
    hosts: ['a', 'b', 'c'],
    flags: { cache: true },
    region: 'eu'
  },
  null,
  2
)
const CSV_LEFT = 'id,region,qty,owner\n1,North,100,Ana\n2,West,50,Ben\n4,South,12,Cy\n'
const CSV_RIGHT = 'id,region,qty,owner\n1,North,140,Ana\n3,Central,70,Dee\n4,South,12,Cy\n'

test('audit extras: comparisons and Quick Look', async ({ app, page }) => {
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)

  await attempt('quick look', async () => {
    const [launcher] = await Promise.all([
      app.waitForEvent('window'),
      page.evaluate(() => window.api.quickLookToggle())
    ])
    await launcher.waitForLoadState('domcontentloaded')
    await launcher.locator('.ql-input').waitFor()
    await shot(page, '50-ql-bare', ['dark'], launcher)
    await launcher.locator('.ql-input').press('ArrowDown')
    await shot(page, '50-ql-shelf', ['dark', 'light'], launcher)
    await launcher.locator('.ql-input').fill('con')
    await shot(page, '50-ql-typed', ['dark', 'light'], launcher)
    await launcher.locator('.ql-input').fill('zzzzq')
    await shot(page, '50-ql-nomatch', ['dark'], launcher)
    await launcher.locator('.ql-input').fill('base64')
    await launcher.waitForTimeout(200)
    await launcher.keyboard.press('Enter')
    await shot(page, '50-ql-tool', ['dark'], launcher)
    await launcher.keyboard.press('Escape')
    await launcher.locator('.ql-input').fill('con')
    await launcher.waitForTimeout(200)
    await launcher.keyboard.press('Enter')
    await shot(page, '50-ql-compose', ['dark'], launcher)
    await launcher.keyboard.press('Escape')
    await launcher.keyboard.press('Escape')
    await launcher.keyboard.press('Escape')
  })

  await attempt('json structure', async () => {
    const [left, right] = pair('json', JSON_LEFT, JSON_RIGHT)
    await openSide(app, page, 'left', left)
    await openSide(app, page, 'right', right)
    await page.waitForTimeout(900)
    await page.mouse.move(1270, 790)
    await shot(page, '60-json-text')
    await openViewMenu(page)
    await shot(page, '60-json-view-menu', ['dark'])
    await closeViewMenu(page)
  })

  await attempt('one side', async () => {
    await page
      .locator('.diff-tabs')
      .getByRole('button', { name: 'New comparison', exact: true })
      .click()
    await page.waitForTimeout(300)
    await shot(page, '61-start')
    const [left] = pair('txt', 'alpha\nbeta\ngamma\n', 'alpha\nBETA\ngamma\ndelta\n')
    await openSide(app, page, 'left', left)
    await page.waitForTimeout(500)
    await shot(page, '61-one-side')
  })

  await attempt('csv grid', async () => {
    await page
      .locator('.diff-tabs')
      .getByRole('button', { name: 'New comparison', exact: true })
      .click()
    const [left, right] = pair('csv', CSV_LEFT, CSV_RIGHT)
    await openSide(app, page, 'left', left)
    await openSide(app, page, 'right', right)
    await page.waitForTimeout(900)
    await page.mouse.move(1270, 790)
    await shot(page, '62-csv')
  })

  await attempt('many tabs', async () => {
    await shot(page, '63-tabs', ['dark'])
    await page
      .locator('.diff-tabs .tab, .diff-tabs [role="tab"]')
      .first()
      .click({ button: 'right' })
    await shot(page, '63-tab-menu', ['dark'])
    await page.keyboard.press('Escape')
  })

  await attempt('snippet edit', async () => {
    await openNewSnippet(page)
    await page.keyboard.type('SELECT id, name FROM users WHERE active = 1;')
    await page.mouse.move(1270, 790)
    await shot(page, '64-snippet-typed')
    await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
    await page.waitForTimeout(400)
    await shot(page, '64-snippet-save-press', ['dark'])
  })

  await attempt('tools panel', async () => {
    await page.keyboard.press('Escape')
    await showPanel(page, 'tools')
    await page.locator('.usb-top input[type="search"]').fill('json')
    await shot(page, '65-tools-search', ['dark'])
    await page.locator('.usb-top input[type="search"]').fill('')
  })

  await attempt('narrow sidebar', async () => {
    await page.setViewportSize({ width: 900, height: 600 })
    await showPanel(page, 'snippets')
    await shot(page, '66-small-window', ['dark'])
    await page.setViewportSize({ width: 1280, height: 800 })
  })
})
