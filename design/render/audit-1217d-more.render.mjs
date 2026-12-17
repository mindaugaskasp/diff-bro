import {
  test,
  showPanel,
  openSide,
  openViewMenu,
  closeViewMenu
} from '../../tests/e2e/Support/fixtures.ts'
import {
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary
} from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 2026-12-17 fourth design audit: the states the first two captures missed.
const OUT = 'design/render/out/audit-1217d'
const setTheme = (page, theme) => inStores(page, `st('settings').setTheme(a)`, theme)

async function shot(page, name, themes = ['dark']) {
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

const SAMPLE =
  '{"name":"api","version":"1.5.0","hosts":["a","b","c"],"flags":{"cache":true,"beta":false}}'

test('audit more: snippets, tools with content, settings', async ({ app, page }) => {
  test.setTimeout(600_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await showPanel(page, 'snippets')
  for (const [name, slug] of [
    ['Service architecture', 'diagram'],
    ['Feature flags', 'json'],
    ['Release notes 3.5', 'jira'],
    ['Backfill script', 'python']
  ]) {
    await attempt(`snippet ${slug}`, async () => {
      await page
        .locator('.snippets-section .row', { hasText: name })
        .first()
        .click({ timeout: 5000 })
      await page.mouse.move(1270, 790)
      await page.waitForTimeout(600)
      await shot(page, `70-snippet-${slug}`, slug === 'json' ? ['dark', 'light'] : ['dark'])
    })
  }
  await attempt('snippet more', async () => {
    await page
      .locator('#toolbar-doc-actions')
      .getByRole('button', { name: 'More snippet actions' })
      .click({ timeout: 5000 })
    await shot(page, '70-snippet-more')
    await page.keyboard.press('Escape')
  })
  await attempt('snippet format menu', async () => {
    await page
      .locator(
        '#toolbar-doc-actions .btn-select select, #toolbar-doc-actions select, .snippet-doc:visible select'
      )
      .first()
      .click({ timeout: 5000 })
    await shot(page, '70-snippet-format')
    await page.keyboard.press('Escape')
  })
  for (const [tool, text] of [
    ['json', SAMPLE],
    ['base64', 'hello world'],
    [
      'jwt',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'
    ],
    ['hash', 'hello world'],
    ['epoch', '1765972800'],
    ['lines', 'b\na\nb\nc'],
    ['url', 'https://example.com/a b?q=1&r=two words']
  ]) {
    await attempt(`tool ${tool}`, async () => {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').textTool = a`, tool)
      await page.waitForTimeout(300)
      await page
        .locator('.dialog textarea, .dialog input[type="text"], .dialog input:not([type])')
        .first()
        .fill(text, { timeout: 5000 })
      await page.waitForTimeout(400)
      await shot(page, `71-tool-${tool}-filled`)
    })
  }
  await closeEveryDialog(page)
  const ids = await seedLibrary(page)
  await attempt('settings scrolled', async () => {
    await dialogOpeners(ids)
      .find((opener) => opener.id === 'settings-appearance')
      .open(page)
    await page.waitForTimeout(300)
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('.dialog *'))
        if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = el.scrollHeight
    })
    await shot(page, '72-settings-appearance-bottom')
    await page.locator('.dialog input[type="checkbox"]').last().check()
    await shot(page, '72-settings-dirty')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
    await shot(page, '72-settings-dirty-escape')
  })
  await closeEveryDialog(page)
  await attempt('json structure', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
    const paths = [join(dir, 'before.json'), join(dir, 'after.json')]
    writeFileSync(
      paths[0],
      JSON.stringify(
        { name: 'api', port: 8080, hosts: ['a', 'b'], flags: { cache: true, trace: false } },
        null,
        2
      )
    )
    writeFileSync(
      paths[1],
      JSON.stringify(
        { name: 'api', port: 8443, hosts: ['a', 'b', 'c'], flags: { cache: true }, region: 'eu' },
        null,
        2
      )
    )
    await page
      .locator('.diff-tabs')
      .getByRole('button', { name: 'New comparison', exact: true })
      .click()
    await openSide(app, page, 'left', paths[0])
    await openSide(app, page, 'right', paths[1])
    await page.waitForTimeout(900)
    const menu = await openViewMenu(page)
    await shot(page, '73-json-view-menu')
    await menu
      .getByText(/structure/i)
      .first()
      .click({ timeout: 4000 })
    await closeViewMenu(page).catch(() => {})
    await page.mouse.move(1270, 500)
    await shot(page, '73-json-structure', ['dark', 'light'])
  })
  await attempt('home long', async () => {
    await showPanel(page, 'home')
    await page.locator('.usb-top input[type="search"]').fill('json')
    await shot(page, '74-home-search')
    await page.locator('.usb-top input[type="search"]').fill('')
    await page.keyboard.press('Escape')
  })
  await attempt('diff row menu', async () => {
    await showPanel(page, 'diffs')
    await page.locator('.sidebar .row:visible').first().hover()
    await shot(page, '75-diff-row-hover')
    await page.locator('.sidebar .row:visible').first().click({ button: 'right' })
    await shot(page, '75-diff-row-menu')
    await page.keyboard.press('Escape')
    await page.getByText('Received', { exact: false }).first().click()
    await shot(page, '75-received')
  })
})
