import {
  test as baseTest,
  freshProfileDir,
  showPanel,
  openSide,
  openViewMenu,
  closeViewMenu,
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
import { gitIn } from '../../tests/e2e/Support/gitIn.ts'
import { mergeInConflict } from '../../tests/e2e/Support/mergeInConflict.ts'
import { runMergetool } from '../../tests/e2e/Support/runMergetool.ts'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

// 2026-12-17 fourth design audit: the surfaces no earlier capture reached.
const OUT = 'design/render/out/audit-1217d'
const ONLY = process.env.ONLY?.split(',')

const test = baseTest.extend({
  profileDir: async ({ isFreshInstall }, use) => {
    const dir = freshProfileDir({ isFreshInstall })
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

const MMD_LEFT =
  'flowchart TD\n  Ingest[Ingest] --> Validate{Valid?}\n  Validate -- yes --> Transform[Transform]\n  Validate -- no --> Reject[Reject]\n  Transform --> Publish[Publish]\n'
const MMD_RIGHT =
  'flowchart TD\n  Ingest[Ingest] --> Validate{Valid?}\n  Validate -- yes --> Enrich[Enrich]\n  Enrich --> Transform[Transform]\n  Validate -- no --> Quarantine[Quarantine]\n  Transform --> Publish[Publish]\n'

test('audit new: comparisons, menus, notices', async ({ app, page, profileDir }) => {
  test.setTimeout(900_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)

  await attempt('menus', async () => {
    const count = await page.locator('.menubar > .menu > button').count()
    for (let place = 0; place < count; place++) {
      const button = page.locator('.menubar > .menu > button').nth(place)
      const label = (await button.innerText()).trim().toLowerCase()
      await button.click()
      await page.waitForTimeout(200)
      await shot(page, `80-menu-${label}`)
      for (const sub of await page
        .locator('.menubar .menu-list [aria-haspopup], .menubar .has-sub, .menubar [data-sub]')
        .all()) {
        await sub.hover().catch(() => {})
        await page.waitForTimeout(250)
        const name = (await sub.innerText())
          .trim()
          .toLowerCase()
          .replace(/[^a-z]+/g, '-')
        await shot(page, `80-menu-${label}-${name}`)
      }
      await page.keyboard.press('Escape')
    }
  })

  await attempt('image diff', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
    const paths = [join(dir, 'before.png'), join(dir, 'after.png')]
    writeFileSync(paths[0], png(320, 200, card(false)))
    writeFileSync(paths[1], png(320, 200, card(true)))
    await openSide(app, page, 'left', paths[0])
    await openSide(app, page, 'right', paths[1])
    await page.waitForTimeout(900)
    await page.mouse.move(1270, 790)
    await shot(page, '81-image-diff', ['dark', 'light'])
    await openViewMenu(page)
    await shot(page, '81-image-view-menu')
    await closeViewMenu(page)
  })

  await attempt('diagram diff', async () => {
    await newTab(page)
    const [left, right] = pair('mmd', MMD_LEFT, MMD_RIGHT)
    await openSide(app, page, 'left', left)
    await openSide(app, page, 'right', right)
    await page.waitForTimeout(1500)
    await page.mouse.move(1270, 790)
    await shot(page, '82-diagram-text', ['dark', 'light'])
    const menu = await openViewMenu(page)
    await shot(page, '82-diagram-view-menu')
    await menu
      .getByText(/diagram/i)
      .first()
      .click({ timeout: 4000 })
    await closeViewMenu(page).catch(() => {})
    await page.waitForTimeout(1200)
    await page.mouse.move(1270, 790)
    await shot(page, '82-diagram-diff', ['dark', 'light'])
  })

  await attempt('text diff find', async () => {
    await newTab(page)
    const [left, right] = pair(
      'txt',
      'alpha\nbeta\ngamma\ndelta\nepsilon\nzeta\n',
      'alpha\nBETA\ngamma\ndelta two\nepsilon\neta\n'
    )
    await openSide(app, page, 'left', left)
    await openSide(app, page, 'right', right)
    await page.waitForTimeout(900)
    await page.mouse.move(1270, 790)
    await shot(page, '83-text-diff', ['dark', 'light'])
    await page.locator('.editor.original .view-line').first().click()
    await page.keyboard.press('ControlOrMeta+f')
    await page.keyboard.type('alpha')
    await page.waitForTimeout(300)
    await shot(page, '83-find', ['dark', 'light'])
    await page.keyboard.press('Escape')
    await page.locator('.editor.modified .view-line').nth(2).click({ button: 'right' })
    await page.waitForTimeout(300)
    await shot(page, '83-pane-context')
    await page.keyboard.press('Escape')
    await page
      .locator('.toolbar [aria-label*="More"], .toolbar .overflow button')
      .last()
      .click({ timeout: 3000 })
    await page.waitForTimeout(250)
    await shot(page, '83-toolbar-overflow', ['dark', 'light'])
    await page.keyboard.press('Escape')
  })

  await attempt('toolbar tips', async () => {
    const buttons = page.locator('.toolbar .btn')
    const count = await buttons.count()
    for (let place = 0; place < count; place++) {
      await buttons.nth(place).hover()
      await page.waitForTimeout(700)
      await shot(page, `83-tip-${place}`)
    }
    await page.mouse.move(700, 500)
  })

  await attempt('status bar', async () => {
    for (const select of await page
      .locator('.status-bar select, .statusbar select, footer select')
      .all()) {
      console.log('STATUS SELECT', await select.getAttribute('aria-label'))
    }
    await shot(page, '83-status', ['dark'])
  })

  await attempt('paste mode', async () => {
    await newTab(page)
    await enterPasteMode(page)
    await page.mouse.move(1270, 790)
    await shot(page, '84-paste-empty', ['dark', 'light'])
    await page.getByPlaceholder('Paste or type the original text').fill('one\ntwo\nthree')
    await shot(page, '84-paste-half')
  })

  await attempt('tab menu', async () => {
    await page.locator('.diff-tabs .tab').first().click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '85-tab-menu', ['dark', 'light'])
    await page.keyboard.press('Escape')
  })

  await attempt('bell', async () => {
    await inStores(page, `const l = st('lan'); l.offers = a; l.offerQueue = []`, [
      {
        id: 'o1',
        kind: 'diff',
        name: 'Q3 pricing config',
        from: 'Ana Petrova',
        fromFp: 'ab',
        expiresAt: Date.now() + 3 * 864e5,
        size: 1200
      },
      {
        id: 'o2',
        kind: 'snippet',
        name: 'Restart api deployment',
        from: 'Chen Wei',
        fromFp: 'cd',
        expiresAt: Date.now() + 864e5,
        size: 300
      }
    ])
    await page.waitForTimeout(300)
    await shot(page, '86-bell-badge')
    await page.getByTestId('lan-bell').click({ timeout: 3000 })
    await page.waitForTimeout(300)
    await shot(page, '86-bell-open', ['dark', 'light'])
    await page.mouse.click(400, 500)
    await inStores(page, `const l = st('lan'); l.offers = []`)
    await page.getByTestId('lan-bell').click({ timeout: 3000 })
    await page.waitForTimeout(300)
    await shot(page, '86-bell-empty')
    await page.mouse.click(400, 500)
  })

  await attempt('notices', async () => {
    await inStores(page, `st('ui').showSidebarNotice('Saved “Q3 pricing config”')`)
    await page.waitForTimeout(250)
    await shot(page, '87-notice', ['dark', 'light'])
  })

  await attempt('keys panel', async () => {
    await showPanel(page, 'keys')
    await page.mouse.move(1270, 790)
    await shot(page, '88-keys', ['dark', 'light'])
    await page.locator('.sidebar .row, .sidebar [class*="key-row"]').nth(1).hover()
    await shot(page, '88-keys-hover')
    await page
      .locator('.sidebar .row, .sidebar [class*="key-row"]')
      .nth(1)
      .click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '88-keys-menu')
    await page.keyboard.press('Escape')
  })

  await attempt('diffs panel', async () => {
    await showPanel(page, 'diffs')
    await page.mouse.move(1270, 790)
    await shot(page, '89-diffs', ['dark', 'light'])
    await page.locator('.sidebar .row').first().hover()
    await shot(page, '89-diffs-hover')
    await page.locator('.sidebar .row').first().click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '89-diffs-menu')
    await page.keyboard.press('Escape')
    await page.locator('.sidebar .row').last().click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '89-received-menu')
    await page.keyboard.press('Escape')
    await page.locator('.sidebar .row').last().click()
    await page.waitForTimeout(900)
    await page.mouse.move(1270, 790)
    await shot(page, '89-received-open', ['dark', 'light'])
  })

  await attempt('snippets panel', async () => {
    await showPanel(page, 'snippets')
    await page.mouse.move(1270, 790)
    await shot(page, '90-snippets', ['dark', 'light'])
    await page.locator('.snippets-section .row').nth(2).click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '90-snippet-row-menu', ['dark', 'light'])
    await page.keyboard.press('Escape')
    await page.locator('.snippets-section .row', { hasText: 'Backfill script' }).first().click()
    await page.waitForTimeout(500)
    await page.mouse.move(1270, 790)
    await shot(page, '90-snippet-view', ['dark', 'light'])
    await snippetMoreMenu(page).click()
    await page.waitForTimeout(250)
    await shot(page, '90-snippet-more')
    await page.getByRole('menuitem', { name: 'History' }).click()
    await page.waitForTimeout(500)
    await shot(page, '90-history-empty', ['dark', 'light'])
  })

  await attempt('snippet edit and history', async () => {
    await page.locator('.snippet-doc:visible .editor-area').click({ position: { x: 90, y: 14 } })
    await page.waitForTimeout(400)
    await page.mouse.move(1270, 790)
    await shot(page, '91-snippet-edit', ['dark', 'light'])
    await page.keyboard.type('# edited\n')
    await shot(page, '91-snippet-dirty')
    await page
      .locator('#toolbar-doc-actions')
      .getByRole('button', { name: 'Save', exact: true })
      .click()
    await page.waitForTimeout(600)
    await shot(page, '91-snippet-saved')
    await snippetMoreMenu(page)
      .click()
      .catch(() => {})
    await page
      .getByRole('menuitem', { name: 'History' })
      .click()
      .catch(() => {})
    await page.waitForTimeout(500)
    await shot(page, '91-history', ['dark', 'light'])
  })

  await attempt('tag manage', async () => {
    await showPanel(page, 'snippets')
    await page
      .locator('.snippets-section .tag-head, .snippets-section [class*="tag-head"]')
      .first()
      .hover()
    await shot(page, '92-tag-head-hover')
    await page
      .locator('.snippets-section .tag-head, .snippets-section [class*="tag-head"]')
      .first()
      .click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '92-tag-menu')
    await page.keyboard.press('Escape')
  })

  await attempt('tools panel', async () => {
    await showPanel(page, 'tools')
    await page.mouse.move(1270, 790)
    await shot(page, '93-tools', ['dark', 'light'])
    await page.locator('.sidebar .tile').first().click({ button: 'right' })
    await page.waitForTimeout(250)
    await shot(page, '93-tool-menu')
    await page.keyboard.press('Escape')
    await page.locator('.usb-top input[type="search"]').fill('zzzz')
    await shot(page, '93-tools-nomatch')
    await page.locator('.usb-top input[type="search"]').fill('')
  })

  await attempt('search across panels', async () => {
    for (const panel of ['home', 'diffs', 'snippets', 'keys']) {
      await showPanel(page, panel)
      await page.locator('.usb-top input[type="search"]').fill('zzzz')
      await page.waitForTimeout(250)
      await shot(page, `94-nomatch-${panel}`)
      await page.locator('.usb-top input[type="search"]').fill('config')
      await page.waitForTimeout(250)
      await shot(page, `94-search-${panel}`)
      await page.locator('.usb-top input[type="search"]').fill('')
      await page.keyboard.press('Escape')
    }
  })

  await attempt('tool errors', async () => {
    for (const [tool, text] of [
      ['json', '{"name": api,}'],
      ['base64', '%%%not-base64%%%'],
      ['jwt', 'not.a.jwt'],
      ['xml', '<a><b></a>'],
      ['epoch', 'tomorrow-ish'],
      ['regex', '([a-z']
    ]) {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').textTool = a`, tool)
      await page.waitForTimeout(300)
      await page
        .locator('.dialog textarea, .dialog input[type="text"], .dialog input:not([type])')
        .first()
        .fill(text, { timeout: 5000 })
      await page.waitForTimeout(400)
      await shot(page, `95-tool-${tool}-error`, tool === 'json' ? ['dark', 'light'] : ['dark'])
    }
    await closeEveryDialog(page)
    await inStores(page, `st('ui').textTool = a`, 'regex')
    await page.waitForTimeout(300)
    const boxes = page.locator(
      '.dialog textarea, .dialog input[type="text"], .dialog input:not([type])'
    )
    await boxes.nth(0).fill('(\\w+)@(\\w+)\\.com')
    await boxes.nth(1).fill('ana@example.com, ben@example.com')
    await page.waitForTimeout(300)
    await shot(page, '95-tool-regex-filled', ['dark', 'light'])
    await closeEveryDialog(page)
    await inStores(page, `st('ui').textTool = a`, 'uuid')
    await shot(page, '95-tool-uuid')
    await closeEveryDialog(page)
    await inStores(page, `st('ui').showCryptDialog = true`)
    await shot(page, '95-tool-crypt', ['dark', 'light'])
    await closeEveryDialog(page)
  })

  const ids = await seedLibrary(page)
  await attempt('narrow dialogs', async () => {
    await page.setViewportSize({ width: 1120, height: 640 })
    for (const id of [
      'settings-appearance',
      'settings-storage',
      'settings-behaviour',
      'share-diff',
      'keyboard-shortcuts',
      'trusted-keys',
      'save-diff'
    ]) {
      await closeEveryDialog(page)
      await dialogOpeners(ids)
        .find((opener) => opener.id === id)
        .open(page)
      await page.waitForTimeout(300)
      await shot(page, `96-narrow-${id}`)
    }
    await closeEveryDialog(page)
    await showPanel(page, 'snippets')
    await page.locator('.snippets-section .row', { hasText: 'Backfill script' }).first().click()
    await shot(page, '96-narrow-snippet')
    await showPanel(page, 'home')
    await shot(page, '96-narrow-home')
    await page.setViewportSize({ width: 1280, height: 800 })
  })

  await attempt('settings panes light', async () => {
    for (const pane of [
      'behaviour',
      'tours',
      'shortcuts',
      'languages',
      'claude',
      'cli',
      'email',
      'storage',
      'limits',
      'logs'
    ]) {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').openSettings(a)`, pane)
      await page.waitForTimeout(300)
      await shot(page, `97-settings-${pane}`, ['light'])
    }
    await closeEveryDialog(page)
    await inStores(page, `st('ui').openSettings(a)`, 'storage')
    await page.waitForTimeout(300)
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('.dialog *'))
        if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = el.scrollHeight
    })
    await shot(page, '97-settings-storage-bottom', ['dark', 'light'])
    await closeEveryDialog(page)
  })

  await attempt('merge', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'diffbro-merge-'))
    const git = gitIn(dir)
    const file = join(dir, 'app.txt')
    git('init', '-q', '-b', 'main')
    mergeInConflict(git, (side) => writeFileSync(file, `one\n${side}\nthree\nfour\n`))
    await runMergetool(profileDir, dir, file)
    await page.locator('.merge-view').waitFor({ timeout: 20000 })
    await page.mouse.move(1270, 790)
    await shot(page, '98-merge', ['dark', 'light'])
  })
})

test.describe('fresh install', () => {
  test.use({ isFreshInstall: true })
  test('audit new: onboarding', async ({ page }) => {
    test.setTimeout(300_000)
    mkdirSync(OUT, { recursive: true })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(1500)
    await shot(page, '99-fresh', ['dark', 'light'])
    await attempt('tour', async () => {
      const start = page
        .locator('.sample-offer button, .coach-mark button, .tour-offer button')
        .first()
      console.log(
        'OFFER',
        await page
          .locator('.sample-offer, .coach-mark, .tour-offer, .daily-tip')
          .evaluateAll((all) =>
            all.map((each) => each.className + ' :: ' + each.innerText.slice(0, 200))
          )
      )
      await start.click({ timeout: 3000 })
      await page.waitForTimeout(600)
      await shot(page, '99-tour-1', ['dark', 'light'])
      for (let step = 2; step < 6; step++) {
        const next = page
          .locator('.coach-mark button', { hasText: /next|continue|got it/i })
          .first()
        if ((await next.count()) === 0) break
        await next.click()
        await page.waitForTimeout(500)
        await shot(page, `99-tour-${step}`)
      }
    })
    await attempt('fresh keys', async () => {
      await page.keyboard.press('Escape')
      await showPanel(page, 'keys')
      await shot(page, '99-fresh-keys', ['dark', 'light'])
      await showPanel(page, 'diffs')
      await shot(page, '99-fresh-diffs', ['dark', 'light'])
      await showPanel(page, 'snippets')
      await shot(page, '99-fresh-snippets', ['dark', 'light'])
      await showPanel(page, 'tools')
      await shot(page, '99-fresh-tools')
    })
  })
})
