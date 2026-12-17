import { test as baseTest, freshProfileDir, showPanel, openSide, openViewMenu, closeViewMenu } from '../../tests/e2e/Support/fixtures.ts'
import { closeEveryDialog, dialogOpeners, inStores, seedLibrary, seedTrustedKeys } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const OUT = 'design/render/out/audit-1217c/probe'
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
    copy.querySelectorAll('.monaco-editor, .view-lines').forEach((s) => (s.innerHTML = ''))
    const box = node.getBoundingClientRect()
    return `<!-- ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} -->\n` + copy.outerHTML.replace(/ data-v-[a-z0-9]+=""/g, '').replace(/<!--[^>]*-->/g, '')
  }, selector)
  writeFileSync(`${OUT}/${name}.html`, html)
}
const open = async (page, ids, id) => {
  await closeEveryDialog(page)
  await dialogOpeners(ids).find((opener) => opener.id === id).open(page)
  await page.waitForTimeout(300)
}
const attempt = async (name, act) => {
  try { await act() } catch (error) { console.log(`SKIPPED ${name}: ${String(error).split('\n')[0]}`) }
}

test('probe', async ({ app, page }) => {
  test.setTimeout(600_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await dump(page, 'home', '.home')
  await showPanel(page, 'snippets')
  for (const name of ['Service architecture', 'Feature flags', 'Release notes 3.5', 'Backfill script'])
    await page.locator('.snippets-section .row', { hasText: name }).first().click()
  await attempt('more', async () => {
    await page.locator('#toolbar-doc-actions').getByRole('button', { name: 'More snippet actions' }).click()
    await dump(page, 'snippet-more', '[role="menu"]')
    await dump(page, 'doc-actions', '#toolbar-doc-actions')
    await page.keyboard.press('Escape')
  })
  const ids = await seedLibrary(page)
  await attempt('structure', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
    const paths = [join(dir, 'before.json'), join(dir, 'after.json')]
    writeFileSync(paths[0], JSON.stringify({ name: 'api', port: 8080, hosts: ['a', 'b'], flags: { cache: true, trace: false } }, null, 2))
    writeFileSync(paths[1], JSON.stringify({ name: 'api', port: 8443, hosts: ['a', 'b', 'c'], flags: { cache: true }, region: 'eu' }, null, 2))
    await page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true }).click()
    await openSide(app, page, 'left', paths[0])
    await openSide(app, page, 'right', paths[1])
    await page.waitForTimeout(900)
    const menu = await openViewMenu(page)
    await dump(page, 'view-menu', '.view-menu, [role="menu"], .popover')
    await menu.getByText(/structure/i).first().click({ timeout: 4000 })
    await closeViewMenu(page).catch(() => {})
    await dump(page, 'tabs', '.diff-tabs')
    await page.evaluate(() => {
      const hit = [...document.querySelectorAll('*')].filter((el) => el.children.length === 0 && el.textContent.trim() === 'before.json' && el.offsetParent)
      window.__label = hit.at(-1)
    })
    const html = await page.evaluate(() => {
      let node = window.__label
      const chain = []
      for (let i = 0; i < 5 && node; i++, node = node.parentElement) {
        const box = node.getBoundingClientRect()
        const cs = getComputedStyle(node)
        chain.push(`${node.tagName}.${node.className} @${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} pos=${cs.position} top=${cs.top} overflow=${cs.overflow} z=${cs.zIndex}`)
      }
      return chain.join('\n')
    })
    writeFileSync(`${OUT}/structure-label.txt`, html)
  })
  await attempt('share', async () => { await open(page, ids, 'share-diff'); await dump(page, 'share', '.dialog') })
  await attempt('network', async () => { await open(page, ids, 'settings-network'); await dump(page, 'network', '.settings-pane'); await dump(page, 'settings-actions', '.dialog-actions') })
  await attempt('email', async () => { await open(page, ids, 'settings-email'); await dump(page, 'email', '.settings-pane') })
  await attempt('appearance', async () => { await open(page, ids, 'settings-appearance'); await dump(page, 'appearance', '.settings-pane') })
  await attempt('json', async () => {
    await closeEveryDialog(page)
    await inStores(page, `st('ui').textTool = a`, 'json')
    await page.waitForTimeout(300)
    await page.locator('.dialog textarea').first().fill('{"name":"api","version":"1.5.0","hosts":["a","b","c"],"flags":{"cache":true,"beta":false}}')
    await page.waitForTimeout(400)
    await dump(page, 'json', '.dialog')
  })
})

baseTest.describe('fresh', () => {
  test.use({ isFreshInstall: true })
  test('probe fresh', async ({ page }) => {
    mkdirSync(OUT, { recursive: true })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(1200)
    await dump(page, 'fresh-home', '.home')
  })
})
