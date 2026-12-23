import { test, showPanel } from '../../tests/e2e/Support/fixtures.ts'
import {
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary
} from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, writeFileSync } from 'node:fs'

// 2026-12-23 sixth design audit: the live DOM behind each candidate finding.
const OUT = 'design/render/out/audit-1223/probe'
const JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

const dump = async (page, name, selector) => {
  const html = await page.evaluate((chosen) => {
    const node = [...document.querySelectorAll(chosen)].at(-1)
    if (!node) return 'NONE'
    const copy = node.cloneNode(true)
    copy.querySelectorAll('svg').forEach((each) => (each.innerHTML = ''))
    copy
      .querySelectorAll('.monaco-editor, .view-lines, .monaco-diff-editor')
      .forEach((each) => (each.innerHTML = ''))
    const box = node.getBoundingClientRect()
    return (
      `<!-- ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} -->\n` +
      copy.outerHTML.replace(/ data-v-[a-z0-9]+=""/g, '').replace(/<!--[^>]*-->/g, '')
    )
  }, selector)
  writeFileSync(`${OUT}/${name}.html`, html)
}

async function attempt(name, act) {
  try {
    await act()
  } catch (error) {
    console.log(`SKIPPED ${name}: ${String(error).split('\n')[0]}`)
  }
}

const openSnippet = async (page, name) => {
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row', { hasText: name }).first().click({ timeout: 5000 })
  await page.mouse.move(1270, 790)
  await page.waitForTimeout(500)
}

const fillTool = async (page, tool, text) => {
  await closeEveryDialog(page)
  await inStores(page, `st('ui').textTool = a`, tool)
  await page.waitForTimeout(300)
  await page
    .locator('.dialog textarea, .dialog input[type="text"], .dialog input:not([type])')
    .first()
    .fill(text, { timeout: 5000 })
  await page.waitForTimeout(400)
}

test('sixth audit: probes', async ({ page }) => {
  test.setTimeout(600_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await dump(page, 'rail', '.sidebar-nav')
  await attempt('rail tip', async () => {
    await page.locator('.sidebar-nav button').first().hover()
    await page.waitForTimeout(900)
    await dump(page, 'rail-tip', '.tip-bubble')
    await page.screenshot({ path: `${OUT}/rail-tip.png` })
  })
  await attempt('jira', async () => {
    await openSnippet(page, 'Release notes 3.5')
    await dump(page, 'jira-doc', '.snippet-doc')
    await dump(page, 'jira-status', '.status-band')
    await dump(page, 'toolbar', '.toolbar')
  })
  await attempt('python', async () => {
    await openSnippet(page, 'Backfill script')
    await dump(page, 'python-status', '.status-band')
    await page
      .locator('#toolbar-doc-actions')
      .getByRole('button', { name: 'More snippet actions' })
      .click({ timeout: 5000 })
    await dump(page, 'snippet-more', '.popover, .rcm, [role="menu"]')
    await page.keyboard.press('Escape')
    await page
      .locator('.snippets-section .row', { hasText: 'Invoice total' })
      .click({ button: 'right' })
    await page.waitForTimeout(300)
    await dump(page, 'row-menu', '.rcm')
    await page.keyboard.press('Escape')
  })
  await attempt('new snippets', async () => {
    for (let count = 0; count < 3; count += 1) {
      await page.locator('[data-tour="snippet-new"]').click()
      await page.waitForTimeout(300)
    }
    await page.mouse.move(1270, 790)
    await dump(page, 'tabs-untitled', '.diff-tabs')
    await dump(page, 'new-snippet-head', '.snippet-doc:not([hidden]) .doc-head, .snippet-doc')
    await page.screenshot({ path: `${OUT}/tabs-untitled.png` })
  })
  for (const [tool, text] of [
    ['jwt', JWT],
    ['lines', 'delta\nalpha\ncharlie\nbravo\nalpha\necho'],
    ['url', 'https://example.com/a b?q=1&r=two words'],
    ['base64', 'hello world'],
    ['epoch', '1765972800'],
    ['hash', 'hello world'],
    ['regex', '\\d+'],
    ['uuid', ''],
    ['xml', '<a><b>1</b></a>'],
    ['patch', '']
  ]) {
    await attempt(`tool ${tool}`, async () => {
      if (text) await fillTool(page, tool, text)
      else {
        await closeEveryDialog(page)
        await inStores(page, `st('ui').textTool = a`, tool)
        await page.waitForTimeout(400)
      }
      await dump(page, `tool-${tool}`, '.dialog')
      await page.screenshot({ path: `${OUT}/tool-${tool}.png` })
    })
  }
  await closeEveryDialog(page)
  const ids = await seedLibrary(page)
  for (const opener of dialogOpeners(ids)) {
    await attempt(opener.id, async () => {
      await closeEveryDialog(page)
      await opener.open(page)
      await page.waitForTimeout(300)
      await page.mouse.move(1270, 790)
      await dump(page, `dlg-${opener.id}`, '.dialog')
      await page.screenshot({ path: `${OUT}/dlg-${opener.id}.png` })
    })
  }
  await closeEveryDialog(page)
  await attempt('palette', async () => {
    await inStores(page, `st('ui').showCommandPalette = true`)
    await page.waitForTimeout(300)
    await dump(page, 'palette', '.palette, .cmdk, [role="dialog"]')
    await page.screenshot({ path: `${OUT}/palette.png` })
    await inStores(page, `st('ui').showCommandPalette = false`)
  })
  await attempt('app menu', async () => {
    const heads = page.locator('.menubar button')
    const count = await heads.count()
    for (let place = 0; place < count; place += 1) {
      await heads.nth(place).click()
      await page.waitForTimeout(250)
      await page.screenshot({ path: `${OUT}/menu-${place}.png` })
      if (place === 0) await dump(page, 'menu', '.menubar')
      await page.keyboard.press('Escape')
    }
  })
})
