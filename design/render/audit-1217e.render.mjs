import {
  test as baseTest,
  freshProfileDir,
  showPanel,
  openSide,
  pickSide,
  enterPasteMode
} from '../../tests/e2e/Support/fixtures.ts'
import {
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary,
  seedTrustedKeys
} from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { gitIn } from '../../tests/e2e/Support/gitIn.ts'
import { mergeInConflict } from '../../tests/e2e/Support/mergeInConflict.ts'
import { runMergetool } from '../../tests/e2e/Support/runMergetool.ts'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

// 2026-12-17 fifth design audit: the surfaces audit IV listed as not captured, and the
// state of every "seen, not drawn" note, with the live DOM of each beside its picture.
const OUT = 'design/render/out/audit-1217e'
const ONLY = process.env.ONLY?.split(',')

const test = baseTest.extend({
  profileDir: async ({ isFreshInstall, hasLan }, use) => {
    const dir = freshProfileDir({ isFreshInstall, hasLan })
    if (!isFreshInstall) seedTrustedKeys(dir)
    await use(dir)
    rmSync(dir, { recursive: true, force: true })
  }
})

const setTheme = (page, theme) => inStores(page, `st('settings').setTheme(a)`, theme)

async function shot(page, name, themes = ['dark'], target = page) {
  for (const theme of themes) {
    await setTheme(page, theme)
    await target.waitForTimeout(450)
    await target.screenshot({ path: `${OUT}/${name}-${theme}.png` })
  }
}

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
  writeFileSync(`${OUT}/probe/${name}.html`, html)
}

async function attempt(name, act) {
  if (ONLY && !ONLY.some((each) => name.includes(each))) return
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

const chunk = (type, body) => {
  const head = Buffer.alloc(4)
  head.writeUInt32BE(body.length)
  const typed = Buffer.concat([Buffer.from(type), body])
  const sum = Buffer.alloc(4)
  sum.writeUInt32BE(crc32(typed))
  return Buffer.concat([head, typed, sum])
}

const png = (width, height, paint) => {
  const rows = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) rows.set(paint(x, y), y * (width * 3 + 1) + 1 + x * 3)
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

const within = (x, y, box) => x > box[0] && x < box[1] && y > box[2] && y < box[3]

const card = (isAfter) => (x, y) => {
  if (y < 40) return [40, 90, 200]
  if (within(x, y, [40, 200, 70, 110])) return isAfter ? [30, 160, 90] : [200, 70, 60]
  if (isAfter && within(x, y, [220, 300, 130, 160])) return [240, 190, 40]
  return [238, 240, 244]
}

const newTab = async (page) => {
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
  await page.waitForTimeout(250)
}

const openPair = async (page, app, paths) => {
  await newTab(page)
  await openSide(app, page, 'left', paths[0])
  await openSide(app, page, 'right', paths[1])
  await page.waitForTimeout(1100)
  await page.mouse.move(1270, 790)
}

const OFFERS = [
  {
    id: 'o1',
    kind: 'diff',
    name: 'Q3 pricing config',
    from: 'Ana Petrova',
    fromFp: 'ab',
    receivedAt: Date.now() - 4 * 60e3,
    expiresAt: Date.now() + 3 * 864e5,
    size: 1200
  },
  {
    id: 'o2',
    kind: 'snippet',
    name: 'Restart api deployment',
    from: 'Chen Wei',
    fromFp: 'cd',
    receivedAt: Date.now() - 2 * 3600e3,
    expiresAt: Date.now() + 864e5,
    size: 300
  }
]

const MMD_LEFT =
  'flowchart TD\n  Ingest[Ingest] --> Validate{Valid?}\n  Validate -- yes --> Transform[Transform]\n  Validate -- no --> Reject[Reject]\n  Transform --> Publish[Publish]\n'
const MMD_RIGHT =
  'flowchart TD\n  Ingest[Ingest] --> Validate{Valid?}\n  Validate -- yes --> Enrich[Enrich]\n  Enrich --> Transform[Transform]\n  Validate -- no --> Quarantine[Quarantine]\n  Transform --> Publish[Publish]\n'
const CSV_LEFT = 'sku,name,price,stock\nA1,Widget,9.99,120\nB2,Gadget,24.50,40\nC3,Gizmo,5.00,0\n'
const CSV_RIGHT =
  'sku,name,price,stock\nA1,Widget,10.49,120\nB2,Gadget,24.50,35\nC3,Gizmo,5.00,0\nD4,Doohickey,3.25,300\n'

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

const SETTINGS = ['behaviour', 'shortcuts', 'claude', 'storage', 'logs']

async function comparisons(page, app) {
  await attempt('image diff', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
    const paths = [join(dir, 'before.png'), join(dir, 'after.png')]
    writeFileSync(paths[0], png(320, 200, card(false)))
    writeFileSync(paths[1], png(320, 200, card(true)))
    await openPair(page, app, paths)
    await shot(page, '10-image-diff', ['dark', 'light'])
    await dump(page, 'image-diff', '.content')
    await dump(page, 'toolbar-image', '.toolbar')
  })
  await attempt('grid diff', async () => {
    await openPair(page, app, pair('csv', CSV_LEFT, CSV_RIGHT))
    await shot(page, '11-grid-diff', ['dark', 'light'])
    await dump(page, 'grid-diff', '.content')
    await dump(page, 'toolbar-grid', '.toolbar')
  })
  await attempt('structure diff', async () => {
    const left = JSON.stringify({ name: 'api', port: 8080, hosts: ['a', 'b'], tls: false }, null, 2)
    const right = JSON.stringify(
      { name: 'api', port: 8443, hosts: ['a', 'b', 'c'], tls: true },
      null,
      2
    )
    await openPair(page, app, pair('json', left, right))
    await shot(page, '12-json-text')
    await dump(page, 'toolbar-json', '.toolbar')
    await dump(page, 'statusbar-json', '.content')
  })
  await attempt('diagram diff', async () => {
    await openPair(page, app, pair('mmd', MMD_LEFT, MMD_RIGHT))
    await shot(page, '13-diagram-text')
    await dump(page, 'toolbar-diagram', '.toolbar')
  })
  await attempt('text diff', async () => {
    await openPair(
      page,
      app,
      pair(
        'txt',
        'alpha\nbeta\ngamma\ndelta\nepsilon\nzeta\n',
        'alpha\nBETA\ngamma\ndelta two\nepsilon\neta\n'
      )
    )
    await shot(page, '14-text-diff')
    await dump(page, 'toolbar-text', '.toolbar')
    await dump(page, 'content-text', '.content')
    await page.setViewportSize({ width: 860, height: 800 })
    await page.waitForTimeout(500)
    await shot(page, '15-narrow-toolbar')
    await page.locator('.toolbar [aria-label="More actions"]').last().click({ timeout: 3000 })
    await page.waitForTimeout(250)
    await shot(page, '15-toolbar-overflow', ['dark', 'light'])
    await dump(page, 'toolbar-overflow', '.toolbar')
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 1280, height: 800 })
  })
}

async function panels(page) {
  await attempt('bell', async () => {
    await inStores(page, `const l = st('lan'); l.offers = a; l.offerQueue = []`, OFFERS)
    await page.waitForTimeout(300)
    await page.getByTestId('lan-bell').click({ timeout: 3000 })
    await page.waitForTimeout(300)
    await shot(page, '20-bell-open', ['dark', 'light'])
    await dump(page, 'bell', '.notifications')
    await page.locator('.notifications .card').first().hover()
    await shot(page, '20-bell-hover')
    await page.mouse.click(400, 500)
    await inStores(page, `const l = st('lan'); l.offers = []`)
    await page
      .getByTestId('lan-bell')
      .click({ timeout: 3000 })
      .catch(() => console.log('NO BELL when empty'))
    await page.waitForTimeout(300)
    await shot(page, '20-bell-empty')
    await page.mouse.click(400, 500)
  })
  await attempt('keys panel', async () => {
    await showPanel(page, 'keys')
    await page.mouse.move(1270, 790)
    await shot(page, '21-keys', ['dark', 'light'])
    await dump(page, 'keys', '.usb-panel')
    await page.locator('.keys-panel li.key').nth(1).hover()
    await shot(page, '21-keys-hover', ['dark', 'light'])
    await page.locator('.keys-panel li.key').nth(1).click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '21-keys-menu')
    await page.keyboard.press('Escape')
    await page.locator('.keys-panel li.key .label').nth(1).click()
    await page.waitForTimeout(200)
    await shot(page, '21-keys-rename')
    await page.keyboard.press('Escape')
  })
  await attempt('diffs panel', async () => {
    await showPanel(page, 'diffs')
    await page.mouse.move(1270, 790)
    await shot(page, '22-diffs', ['dark', 'light'])
    await dump(page, 'diffs', '.usb-panel')
    await page.locator('li.diff').first().hover()
    await shot(page, '22-diffs-hover', ['dark', 'light'])
    await page.locator('li.diff').first().click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '22-diffs-menu', ['dark', 'light'])
    await dump(page, 'diffs-menu', '.rcm')
    await page.keyboard.press('Escape')
    const received = page.locator('li.diff', { has: page.locator('.from') }).first()
    await received.click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '22-received-menu')
    await page.keyboard.press('Escape')
    await received.locator('.stack').click()
    await page.waitForTimeout(1000)
    await page.mouse.move(1270, 790)
    await shot(page, '22-received-open', ['dark', 'light'])
    await dump(page, 'received-open', '.content')
    await dump(page, 'toolbar-received', '.toolbar')
  })
  await attempt('tag header', async () => {
    await showPanel(page, 'snippets')
    await dump(page, 'snippets', '.usb-panel')
    const head = page.locator('.snippets-section .tag-tree > li').first()
    await head.hover()
    await shot(page, '23-tag-head-hover')
    await head.click({ button: 'right', position: { x: 60, y: 10 } })
    await page.waitForTimeout(250)
    await shot(page, '23-tag-head-context')
    await page.keyboard.press('Escape')
  })
}

async function dialogs(page, ids) {
  const open = async (id) => {
    await closeEveryDialog(page)
    await dialogOpeners(ids)
      .find((opener) => opener.id === id)
      .open(page)
    await page.waitForTimeout(350)
  }
  await attempt('settings', async () => {
    for (const pane of SETTINGS) {
      await open(`settings-${pane}`)
      await shot(page, `30-settings-${pane}`, ['dark'])
      await dump(page, `settings-${pane}`, '.dialog')
    }
  })
  await attempt('share key', async () => {
    await open('share-key')
    await shot(page, '31-share-key', ['dark', 'light'])
    await dump(page, 'share-key', '.dialog')
    await page.locator('.dialog input[type="text"]').fill('')
    await page.waitForTimeout(200)
    await shot(page, '31-share-key-empty')
    await open('trusted-keys')
    await shot(page, '31-trusted-keys', ['dark', 'light'])
    await dump(page, 'trusted-keys', '.dialog')
    await open('error-report')
    await shot(page, '31-error-report')
    await dump(page, 'error-report', '.dialog')
  })
  await attempt('tools', async () => {
    for (const tool of TOOLS) {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').textTool = a`, tool)
      await page.waitForTimeout(350)
      await shot(page, `32-tool-${tool}`)
      await dump(page, `tool-${tool}`, '.dialog')
    }
    await closeEveryDialog(page)
  })
  await attempt('palette', async () => {
    await inStores(page, `st('ui').openToolsPalette()`)
    await page.waitForTimeout(350)
    await shot(page, '33-palette-tools', ['dark', 'light'])
    await dump(page, 'palette-tools', '.palette, [role="dialog"]')
    await closeEveryDialog(page)
    await page.keyboard.press('ControlOrMeta+k')
    await page.waitForTimeout(350)
    await shot(page, '33-palette-all')
    await dump(page, 'palette-all', '.palette, [role="dialog"]')
    await page.keyboard.press('Escape')
    await closeEveryDialog(page)
  })
  await attempt('menus', async () => {
    for (const label of ['View', 'Tools', 'Security']) {
      await page.locator('.menubar > .menu > button', { hasText: label }).click()
      await page.waitForTimeout(250)
      await shot(page, `34-menu-${label.toLowerCase()}`, ['dark'])
      await dump(page, `menu-${label.toLowerCase()}`, '.menubar .menu:has(button.active)')
      await page.keyboard.press('Escape')
    }
  })
  await attempt('paste', async () => {
    await newTab(page)
    await enterPasteMode(page)
    await page.mouse.move(1270, 790)
    await shot(page, '35-paste', ['dark', 'light'])
    await dump(page, 'paste', '.paste')
  })
}

test('audit V: seeded surfaces', async ({ app, page }) => {
  test.setTimeout(1_500_000)
  mkdirSync(`${OUT}/probe`, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await comparisons(page, app)
  await panels(page)
  const ids = await seedLibrary(page)
  await dialogs(page, ids)
})

test('audit V: merge view', async ({ page, profileDir }) => {
  test.setTimeout(300_000)
  mkdirSync(`${OUT}/probe`, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-merge-'))
  const git = gitIn(dir)
  const file = join(dir, 'app.txt')
  git('init', '-q', '-b', 'main')
  mergeInConflict(git, (side) =>
    writeFileSync(file, `one\n${side}\nthree\nfour\nfive ${side}\nsix\n`)
  )
  await runMergetool(profileDir, dir, file).catch((error) => console.log(`MERGE ${String(error)}`))
  await page.locator('.merge-view').waitFor({ timeout: 30000 })
  await page.mouse.move(1270, 790)
  await shot(page, '40-merge', ['dark', 'light'])
  await dump(page, 'merge', '.content')
  await dump(page, 'toolbar-merge', '.toolbar')
  await page
    .getByTestId('merge-take-theirs')
    .first()
    .click()
    .catch(() => {})
  await page.waitForTimeout(400)
  await shot(page, '40-merge-taken', ['dark'])
})

test.describe('fresh install', () => {
  test.use({ isFreshInstall: true })
  test('audit V: onboarding', async ({ page }) => {
    test.setTimeout(300_000)
    mkdirSync(`${OUT}/probe`, { recursive: true })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.locator('.sample-offer').waitFor()
    await shot(page, '50-tour-1', ['dark', 'light'])
    await dump(page, 'tour-1', '.sample-offer')
    await page.locator('.sample-offer').getByRole('button', { name: 'Load them for me' }).click()
    await page.locator('.coach-mark').waitFor()
    await page.waitForTimeout(500)
    await shot(page, '50-tour-2', ['dark', 'light'])
    await dump(page, 'tour-2', '.coach-mark')
    await page.locator('[data-tour="save"]').click()
    await page.waitForTimeout(400)
    await shot(page, '50-tour-2-save')
    await page
      .getByRole('dialog', { name: 'Save diff' })
      .getByRole('button', { name: 'Save', exact: true })
      .click()
    await page.waitForTimeout(700)
    await shot(page, '50-tour-3', ['dark', 'light'])
    await dump(page, 'tour-3', '.coach-mark')
    await page.locator('.usb-top input[type="search"]').fill('conf')
    await page.locator('.tour-done').waitFor()
    await page.waitForTimeout(400)
    await shot(page, '50-tour-done', ['dark', 'light'])
    await dump(page, 'tour-done', '.tour-done')
    await page.locator('.tour-done').getByRole('button', { name: 'Snippets' }).click()
    await page.waitForTimeout(700)
    await shot(page, '50-tour-snippets-1', ['dark'])
    await dump(page, 'tour-snippets-1', '.coach-mark, .sample-offer')
  })
})

const narrowToolbar = async (page) => {
  for (const width of [1100, 1040, 980, 940, 900, 860, 820, 760]) {
    await page.setViewportSize({ width, height: 800 })
    await page.waitForTimeout(500)
    if ((await page.locator('.toolbar [aria-label="More actions"]').count()) > 0) return width
  }
  return 0
}

test('audit V: the rest', async ({ app, page }) => {
  test.setTimeout(900_000)
  mkdirSync(`${OUT}/probe`, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await attempt('image diff', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
    const paths = [join(dir, 'before.png'), join(dir, 'after.png')]
    writeFileSync(paths[0], png(320, 200, card(false)))
    writeFileSync(paths[1], png(320, 200, card(true)))
    await newTab(page)
    await pickSide(app, 'left', paths[0])
    await page.waitForTimeout(700)
    await shot(page, '10-image-one')
    await pickSide(app, 'right', paths[1])
    await page.waitForTimeout(1500)
    await page.mouse.move(1270, 790)
    await shot(page, '10-image-diff', ['dark', 'light'])
    await dump(page, 'image-diff', '.content')
    await dump(page, 'toolbar-image', '.toolbar')
  })
  await attempt('overflow', async () => {
    await openPair(page, app, pair('txt', 'alpha\nbeta\n', 'alpha\nBETA\n'))
    console.log('OVERFLOW AT', await narrowToolbar(page))
    await shot(page, '15-narrow-toolbar')
    await page.locator('.toolbar [aria-label="More actions"]').last().click({ timeout: 3000 })
    await page.waitForTimeout(250)
    await shot(page, '15-toolbar-overflow', ['dark', 'light'])
    await dump(page, 'toolbar-overflow', '.toolbar')
    await page.keyboard.press('Escape')
  })
  await page.setViewportSize({ width: 1280, height: 800 })
  await attempt('received', async () => {
    await showPanel(page, 'diffs')
    await page.locator('.usb-panel').getByText('Received').first().click()
    await page.waitForTimeout(400)
    await shot(page, '22-received', ['dark', 'light'])
    await dump(page, 'received', '.usb-panel')
    const row = page.locator('li.diff').first()
    await row.hover()
    await shot(page, '22-received-hover')
    await row.click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '22-received-menu')
    await page.keyboard.press('Escape')
    await row.locator('.stack').click()
    await page.waitForTimeout(1200)
    await page.mouse.move(1270, 790)
    await shot(page, '22-received-open', ['dark', 'light'])
    await dump(page, 'received-open', '.content')
    await dump(page, 'toolbar-received', '.toolbar')
  })
  await attempt('tag manage', async () => {
    await showPanel(page, 'snippets')
    const head = page.locator('.snippets-section .ts-head', { hasText: 'backend' }).first()
    await head.hover()
    await shot(page, '23-tag-head-hover')
    await head.click({ button: 'right' })
    await page.waitForTimeout(300)
    await shot(page, '23-tag-manage', ['dark', 'light'])
    await dump(page, 'tag-manage', '.manage')
    await page.keyboard.press('Escape')
    await page.mouse.click(900, 600)
  })
  await attempt('export states', async () => {
    await showPanel(page, 'diffs')
    await page.locator('.usb-panel').getByText('Mine').first().click()
    const row = page.locator('li.diff').first()
    await inStores(
      page,
      `const v = st('vault'); window.keptLoad = v.load; v.load = () => new Promise((done) => { window.release = () => done(null) })`
    )
    await row.hover()
    await row.getByRole('button', { name: 'Export as image' }).click()
    await page.waitForTimeout(500)
    await shot(page, '60-export-expired-pending')
    await page.evaluate(() => window.release())
    await page.waitForTimeout(500)
    await shot(page, '60-export-expired-notice')
    await inStores(page, `st('vault').load = window.keptLoad`)
    await page.waitForTimeout(4000)
    await row.hover()
    await row.getByRole('button', { name: 'Export as image' }).click()
    await page.locator('.dialog .shot img').waitFor()
    await page.waitForTimeout(500)
    await shot(page, '60-export-plain')
    await inStores(
      page,
      `const e = st('imageExport'); e.picture = { ...e.picture, isTruncated: true, hiddenColumns: 3 }`
    )
    await page.waitForTimeout(300)
    await shot(page, '60-export-warned', ['dark', 'light'])
    await dump(page, 'export-warned', '.dialog')
    await closeEveryDialog(page)
  })
  await attempt('quick look', async () => {
    const [launcher] = await Promise.all([
      app.waitForEvent('window'),
      page.evaluate(() => window.api.quickLookToggle())
    ])
    await launcher.waitForLoadState('domcontentloaded')
    await launcher.locator('.ql-input').waitFor()
    await launcher.waitForTimeout(600)
    await launcher.screenshot({ path: `${OUT}/70-ql-rest-dark.png` })
    await launcher.locator('.ql-add').click()
    await launcher.locator('.ql-compose').waitFor()
    await launcher.waitForTimeout(500)
    await launcher.screenshot({ path: `${OUT}/70-ql-compose-empty-dark.png` })
    await launcher
      .locator('.ql-compose-text')
      .fill('kubectl rollout restart deployment/api\nkubectl get pods -w')
    await launcher.waitForTimeout(500)
    await launcher.screenshot({ path: `${OUT}/70-ql-compose-dark.png` })
    const html = await launcher.evaluate(() => {
      const copy = document.querySelector('.ql').cloneNode(true)
      copy.querySelectorAll('svg').forEach((each) => (each.innerHTML = ''))
      return copy.outerHTML.replace(/ data-v-[a-z0-9]+=""/g, '').replace(/<!--[^>]*-->/g, '')
    })
    writeFileSync(`${OUT}/probe/ql-compose.html`, html)
    await launcher.keyboard.press('Escape')
    await launcher.waitForTimeout(400)
    await launcher.screenshot({ path: `${OUT}/70-ql-after-escape-dark.png` })
  })
})

test('audit V: quick look', async ({ app, page }) => {
  test.setTimeout(300_000)
  mkdirSync(`${OUT}/probe`, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await launcher.locator('.ql-input').waitFor()
  await shot(page, '70-ql-rest', ['dark'], launcher)
  await launcher.locator('.ql-add').click()
  await launcher.locator('.ql-compose').waitFor()
  await shot(page, '70-ql-compose-empty', ['dark', 'light'], launcher)
  await launcher
    .locator('.ql-compose-text')
    .fill('kubectl rollout restart deployment/api\nkubectl get pods -w')
  await shot(page, '70-ql-compose', ['dark', 'light'], launcher)
  const html = await launcher.evaluate(() => {
    const copy = document.querySelector('.ql').cloneNode(true)
    copy.querySelectorAll('svg').forEach((each) => (each.innerHTML = ''))
    return copy.outerHTML.replace(/ data-v-[a-z0-9]+=""/g, '').replace(/<!--[^>]*-->/g, '')
  })
  writeFileSync(`${OUT}/probe/ql-compose.html`, html)
  await launcher.keyboard.press('Escape')
  await shot(page, '70-ql-after-escape', ['dark'], launcher)
  await launcher.keyboard.press('ControlOrMeta+Enter').catch(() => {})
})
