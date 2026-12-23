import { test, showPanel, openSide, editInPlace } from '../../tests/e2e/Support/fixtures.ts'
import { inStores } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Vertical tab placement, three ways, drawn on the live app beside today's strip.
const OUT = 'design/render/out/vertical-tabs'
const THEMES = [
  'dark',
  'light',
  'solar',
  'neon',
  'contrast',
  'nord',
  'sepia',
  'dim',
  'beacon',
  'meridian',
  'linen',
  'bloom',
  'nyan',
  'matrix',
  'volcano',
  'amber',
  'tide',
  'ember',
  'graphite',
  'vector'
]
const OPTIONS = ['column-left', 'sidebar-section', 'column-right']

const setTheme = async (page, theme) => {
  await inStores(page, `st('settings').setTheme(a)`, theme)
  await page.waitForTimeout(380)
}

const YAML = [
  'replicas: 3\nimage: api:1.41\nenv: staging\nlog_level: debug\ntimeout: 30s\nregion: eu-west-1\n',
  'replicas: 6\nimage: api:1.42\nenv: production\nlog_level: warn\ntimeout: 30s\nregion: eu-west-1\n'
]
const PAIRS = [
  ['deploy.staging.yaml', 'deploy.production.yaml'],
  ['nginx.conf', 'nginx.conf.bak'],
  [
    'customer-export-2026-11-30-eu-west-final.json',
    'customer-export-2026-12-23-eu-west-final-reviewed.json'
  ],
  ['pricing-q3.csv', 'pricing-q4.csv'],
  ['schema.v41.sql', 'schema.v42.sql']
]
const SNIPPETS = ['Service architecture', 'Feature flags', 'Release notes 3.5', 'Backfill script']

const newTab = async (page) => {
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
  await page.waitForTimeout(250)
}

const openPair = async (page, app, names) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-vtabs-'))
  const paths = names.map((name) => join(dir, name))
  paths.forEach((path, place) => writeFileSync(path, YAML[place]))
  await newTab(page)
  await openSide(app, page, 'left', paths[0])
  await openSide(app, page, 'right', paths[1])
  await page.waitForTimeout(900)
}

const openSnippet = async (page, name) => {
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row', { hasText: name }).first().click({ timeout: 5000 })
  await page.waitForTimeout(400)
}

async function openEverything(page, app) {
  for (const place of [0, 1, 2, 3, 4]) {
    await openPair(page, app, PAIRS[place])
    if (SNIPPETS[place]) await openSnippet(page, SNIPPETS[place])
  }
  await page.locator('.diff-tabs .tab', { hasText: 'Backfill script' }).locator('.tab-open').click()
  await editInPlace(page)
  await page.keyboard.type('-- dry run first\n')
  await page.locator('.diff-tabs .tab', { hasText: 'deploy.staging' }).locator('.tab-open').click()
  await showPanel(page, 'diffs')
  await page.mouse.move(900, 640)
  await page.waitForTimeout(500)
}

const sized = async (app, page, [width, height]) => {
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(2)
  })
  await page.setViewportSize({ width: width * 2, height: height * 2 })
  await page.waitForTimeout(500)
}

// Page-side: window.vt.apply(option) redraws the strip, window.vt.undo() puts it back.
const installVertical = () => {
  const CSS = `
  .vt-col { flex: none; width: 200px; display: flex; flex-direction: column; min-height: 0;
    background: var(--bg-panel); }
  .vt-col.vt-left { border-right: 1px solid var(--border); }
  .vt-col.vt-right { border-left: 1px solid var(--border); }
  .vt-section { flex: none; display: flex; flex-direction: column; min-height: 0; max-height: 40vh;
    border-bottom: 1px solid var(--border); }
  .vt-head { flex: none; display: flex; align-items: center; gap: var(--space-2);
    height: var(--control-h); padding: 0 var(--space-2) 0 var(--space-3);
    border-bottom: 1px solid var(--border); color: var(--text); font-size: var(--font-sm);
    font-weight: 600; box-sizing: content-box; }
  .vt-section .vt-head { height: var(--control-h-sm); border-bottom: 0;
    padding: var(--space-2) var(--space-2) var(--space-1) var(--space-3); }
  .vt-head .vt-grow { flex: 1; }
  .vt-host .diff-tabs { flex: 1 1 auto !important; min-height: 0; min-width: 0 !important;
    display: flex; flex-direction: column; align-items: stretch; height: auto; }
  .vt-host .diff-tabs .scroll { display: none !important; }
  .vt-host .diff-tabs .track { flex: 1 1 auto !important; flex-direction: column;
    align-items: stretch !important; overflow-x: hidden !important; overflow-y: auto !important;
    min-height: 0; }
  .vt-host .diff-tabs .tab { flex: none !important; width: auto; max-width: none !important;
    min-width: 0 !important; height: var(--control-h); border-bottom: 0 !important;
    border-left: 0 !important; box-shadow: inset 2px 0 0 transparent; }
  .vt-right .diff-tabs .tab { box-shadow: inset 2px 0 0 transparent; }
  .vt-host .diff-tabs .tab.active { box-shadow: inset 2px 0 0 var(--accent); }
  .vt-host .diff-tabs .tab .tab-open { flex-wrap: nowrap !important; overflow: hidden;
    text-align: left; }
  .vt-host .diff-tabs .tab .name { height: auto !important; flex: 1; text-align: left; }
  .vt-host .diff-tabs .kind, .vt-host .diff-tabs .vt-kind { flex: none; width: 1em; height: 1em;
    color: var(--text-meta); }
  .vt-head .add { display: inline-flex; align-items: center; justify-content: center; flex: none;
    width: var(--control-h-sm); height: var(--control-h-sm); margin: 0;
    border: 1px solid var(--btn-edge); border-radius: var(--radius-sm); background: transparent;
    color: var(--text); cursor: pointer; }
  .vt-title { flex: 0 1 auto; min-width: 0; padding: 0 var(--space-3); overflow: hidden;
    text-overflow: ellipsis; white-space: nowrap; color: var(--text); font-size: var(--font-md);
    height: var(--control-h); line-height: var(--control-h);
    font-weight: 600; }
  `
  const made = (tag, name, text = '') => {
    const node = document.createElement(tag)
    node.className = name
    node.textContent = text
    return node
  }
  const moved = []
  const added = []
  const move = (node, parent, before = null) => {
    moved.push([node, node.parentNode, node.nextSibling])
    parent.insertBefore(node, before)
  }
  const add = (node, parent, before = null) => {
    added.push(node)
    parent.insertBefore(node, before)
    return node
  }
  const tabs = () => document.querySelector('.diff-tabs')
  const fullName = () =>
    document.querySelector('.diff-tabs .tab.active .tab-open').dataset.tip.split(' — ')[0]

  function head(label) {
    const band = made('div', 'vt-head')
    const count = made(
      'span',
      'count-chip',
      String(document.querySelectorAll('.diff-tabs .tab').length)
    )
    band.append(made('span', '', label), count, made('span', 'vt-grow'))
    return band
  }
  function giveIcons() {
    const model = document.querySelector('.seg-opt[data-value="diffs"] svg')
    for (const tab of document.querySelectorAll('.diff-tabs .tab-open')) {
      if (tab.querySelector('.kind')) continue
      const icon = model.cloneNode(true)
      icon.classList.add('vt-kind')
      add(icon, tab, tab.firstChild)
    }
  }
  function host(holder, label) {
    holder.classList.add('vt-host')
    const band = add(head(label), holder)
    move(tabs(), holder)
    move(document.querySelector('.diff-tabs .add'), band)
    giveIcons()
    const bar = document.querySelector('.topbar')
    add(made('div', 'vt-title', fullName()), bar, bar.firstChild)
  }
  const PLACES = {
    'column-left': () => {
      const pane = document.querySelector('.pane')
      host(add(made('div', 'vt-col vt-left'), pane.parentNode, pane), 'Open')
    },
    'column-right': () => {
      const pane = document.querySelector('.pane')
      host(add(made('div', 'vt-col vt-right'), pane.parentNode), 'Open')
    },
    'sidebar-section': () => {
      const list = document.querySelector('.usb-scroll')
      host(add(made('div', 'vt-section'), list.parentNode, list), 'Open')
    }
  }
  function apply(option) {
    add(made('style', '', CSS), document.head)
    PLACES[option]()
  }
  function undo() {
    for (const [node, parent, before] of moved.splice(0).reverse())
      parent.insertBefore(node, before?.parentNode === parent ? before : null)
    for (const node of added.splice(0)) node.remove()
  }
  // Sixteen is the most the app opens: the rest are copies of what is there.
  function fill(names) {
    const track = document.querySelector('.diff-tabs .track')
    const model = [...track.querySelectorAll('.tab:not(.active)')].find(
      (tab) => !tab.querySelector('.dirty')
    )
    for (const name of names) {
      const copy = add(model.cloneNode(true), track)
      copy.querySelector('.name').textContent = name
    }
    document.querySelector('.vt-head .count-chip').textContent = String(track.children.length)
  }
  window.vt = { apply, undo, fill }
}

const MORE = [
  'Rotate signing key',
  'Postgres vacuum report',
  'Incident 2291 timeline',
  'Onboarding checklist',
  'curl: orders API',
  'Terraform plan output',
  'Weekly status'
]

const sidebarHidden = (page, isHidden) =>
  inStores(page, `st('settings').setSidebarCollapsed(a)`, isHidden)

const hoverTab = async (page, name) => {
  await page.evaluate(() => {
    for (const tab of document.querySelectorAll('.diff-tabs .tab:not(.active) .tab-open'))
      delete tab.dataset.tip
  })
  await page.locator('.diff-tabs .tab', { hasText: name }).hover()
  await page.waitForTimeout(120)
}

async function shootThemes(page, option) {
  for (const theme of THEMES) {
    await setTheme(page, theme)
    await hoverTab(page, 'Feature flags')
    const isShown = theme === 'dark' || theme === 'light'
    if (isShown) await page.screenshot({ path: `${OUT}/${option}-${theme}.png` })
    await page.screenshot({
      path: `${OUT}/themes/${option}-${theme}.jpg`,
      type: 'jpeg',
      quality: 80,
      clip:
        option === 'column-right'
          ? { x: 1760, y: 0, width: 800, height: 700 }
          : { x: 0, y: 0, width: 1240, height: 700 }
    })
  }
  await setTheme(page, 'dark')
}

async function shootStates(app, page, option) {
  await sized(app, page, [1120, 1400])
  await page.mouse.move(700, 900)
  await page.screenshot({ path: `${OUT}/${option}-tall-dark.png` })
  await sized(app, page, [1120, 640])
  await page.evaluate((names) => {
    window.vt.fill(names)
  }, MORE)
  await page.screenshot({ path: `${OUT}/${option}-min-16-tabs-dark.png` })
  // In the sidebar the list goes when the sidebar does, so the strip comes back.
  if (option === 'sidebar-section') await page.evaluate(() => window.vt.undo())
  await sidebarHidden(page, true)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/${option}-min-sidebar-hidden-dark.png` })
  await sidebarHidden(page, false)
  await page.waitForTimeout(400)
}

test('vertical tabs', async ({ app, page }) => {
  test.setTimeout(900_000)
  mkdirSync(`${OUT}/themes`, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await openEverything(page, app)
  await sized(app, page, [1280, 800])
  for (const theme of ['dark', 'light']) {
    await setTheme(page, theme)
    await page.screenshot({ path: `${OUT}/today-${theme}.png` })
  }
  await setTheme(page, 'dark')
  await sized(app, page, [1120, 1400])
  await page.screenshot({ path: `${OUT}/today-tall-dark.png` })
  await sized(app, page, [1120, 640])
  await page.screenshot({ path: `${OUT}/today-min-dark.png` })
  await page.evaluate(installVertical)
  for (const option of OPTIONS) {
    await sized(app, page, [1280, 800])
    await page.evaluate((chosen) => {
      window.vt.apply(chosen)
    }, option)
    await page.waitForTimeout(300)
    await shootThemes(page, option)
    if (option === 'column-left') {
      await page.locator('.diff-tabs .tab', { hasText: 'nginx.conf' }).click({ button: 'right' })
      await page.waitForTimeout(300)
      await page.evaluate(() => {
        const reworded = { 'Close to the Left': 'Close Above', 'Close to the Right': 'Close Below' }
        for (const entry of document.querySelectorAll('[role="menuitem"]'))
          entry.textContent = reworded[entry.textContent.trim()] ?? entry.textContent
      })
      await page.screenshot({ path: `${OUT}/${option}-menu-dark.png` })
      await page.keyboard.press('Escape')
    }
    await shootStates(app, page, option)
    await page.evaluate(() => {
      window.vt.undo()
    })
  }
})
