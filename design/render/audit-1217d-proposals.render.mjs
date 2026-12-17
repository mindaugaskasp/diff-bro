import {
  test as baseTest,
  freshProfileDir,
  showPanel,
  openSide,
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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 2026-12-17 fourth design audit: each finding as it stands, its problem spots measured,
// then patched on the live DOM. A finding with several parts is joined on the host.
const OUT = 'design/render/out/audit-1217d/ba'
const MARKS = `${OUT}/marks.json`
const ONLY = process.env.ONLY?.split(',')
const SHOWN = ['dark', 'light']
const OTHERS = [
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

const test = baseTest.extend({
  profileDir: async ({ isFreshInstall }, use) => {
    const dir = freshProfileDir({ isFreshInstall })
    if (!isFreshInstall) seedTrustedKeys(dir)
    await use(dir)
    rmSync(dir, { recursive: true, force: true })
  }
})

const setTheme = async (page, theme) => {
  await inStores(page, `st('settings').setTheme(a)`, theme)
  await page.waitForTimeout(380)
}

const boxOf = async (page, selector, pad = 14) => {
  const box = await page.evaluate((chosen) => {
    const edge = [...document.querySelectorAll(chosen)].at(-1).getBoundingClientRect()
    return { x: edge.x, y: edge.y, width: edge.width, height: edge.height }
  }, selector)
  return {
    x: Math.max(0, box.x - pad),
    y: Math.max(0, box.y - pad),
    width: Math.min(1280, box.width + pad * 2),
    height: Math.min(800, box.height + pad * 2)
  }
}

const scaled = (clip) => ({
  x: clip.x * 2,
  y: clip.y * 2,
  width: Math.min(clip.width, 1280 - clip.x) * 2,
  height: Math.min(clip.height, 800 - clip.y) * 2
})

// Page-side: the union box of the elements a mark names, by selector, or by selector and text.
const installMarker = () => {
  window.spot = (number, chosen, text) => {
    const all = (
      typeof chosen === 'string' ? [...document.querySelectorAll(chosen)] : chosen
    ).filter(
      (each) =>
        each.offsetParent !== null && (text === undefined || text.test(each.textContent.trim()))
    )
    if (all.length === 0) return { number, missing: String(chosen) }
    const boxes = all.map((each) => each.getBoundingClientRect())
    const left = Math.min(...boxes.map((box) => box.left))
    const top = Math.min(...boxes.map((box) => box.top))
    const right = Math.max(...boxes.map((box) => box.right))
    const bottom = Math.max(...boxes.map((box) => box.bottom))
    return { number, x: left, y: top, width: right - left, height: bottom - top }
  }
}

const openDialog = (id) => async (page, ids) => {
  await closeEveryDialog(page)
  await dialogOpeners(ids)
    .find((opener) => opener.id === id)
    .open(page)
  await page.waitForTimeout(300)
}

const newTab = async (page) => {
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
  await page.waitForTimeout(250)
}

const openJsonPair = async (page, app) => {
  await newTab(page)
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
  const paths = [join(dir, 'before.json'), join(dir, 'after.json')]
  writeFileSync(paths[0], JSON.stringify({ name: 'api', port: 8080, hosts: ['a', 'b'] }, null, 2))
  writeFileSync(
    paths[1],
    JSON.stringify({ name: 'api', port: 8443, hosts: ['a', 'b', 'c'] }, null, 2)
  )
  await openSide(app, page, 'left', paths[0])
  await openSide(app, page, 'right', paths[1])
  await page.waitForTimeout(900)
}

const openSnippets = async (page, names) => {
  await showPanel(page, 'snippets')
  for (const name of names)
    await page.locator('.snippets-section .row', { hasText: name }).first().click()
  await page.waitForTimeout(400)
}

const search = (page) => page.locator('.usb-top input[type="search"]')
const rest = async (page) => {
  await page.mouse.move(900, 640)
  await page.waitForTimeout(250)
}
const clearSearch = async (page) => {
  await search(page).fill('')
  await page.keyboard.press('Escape')
}
const SIDE = { x: 0, y: 29, width: 312, height: 232 }
const TALL = { ...SIDE, height: 300 }
const PANE = { x: 76, y: 54, width: 1130, height: 400 }

const noMatchIn = (panel) => async (page) => {
  await showPanel(page, 'tools')
  await search(page).fill('zzzz')
  await page.waitForTimeout(200)
  await page.evaluate(() => {
    window.shared = document.querySelector('.usb-scroll .no-matches').outerHTML
  })
  await showPanel(page, panel)
  await search(page).fill('zzzz')
  await rest(page)
}

const FINDINGS = [
  {
    id: 'paste-actions',
    setup: async (page) => {
      await newTab(page)
      await enterPasteMode(page)
      await page
        .getByPlaceholder('Paste or type the original text')
        .fill('replicas: 3\nimage: api:1.4.2\nmemory: 512Mi')
      await page
        .getByPlaceholder('Paste or type the changed text')
        .fill('replicas: 5\nimage: api:1.5.0\nmemory: 1Gi')
      await page.locator('.paste .pane-label').first().click()
      await rest(page)
    },
    clip: async () => ({ x: 312, y: 60, width: 968, height: 720 }),
    marks: () => [window.spot(1, '.paste .actions .btn')],
    patch: () => {
      const row = document.querySelector('.paste .actions')
      row.style.justifyContent = 'flex-end'
      row.append(row.querySelector('.btn-primary'))
    }
  },
  {
    id: 'menu-ellipsis',
    setup: async (page) => {
      await showPanel(page, 'home')
      await page.locator('.menubar > .menu > button').first().click()
      await page.waitForTimeout(250)
    },
    clip: async () => ({ x: 0, y: 0, width: 300, height: 386 }),
    marks: () => {
      const items = [...document.querySelectorAll('.menubar .dropdown .item')]
      return [window.spot(1, items, /^Open (Left|Right)/), window.spot(2, items, /^(Save|Share)/)]
    },
    patch: () => {
      for (const label of document.querySelectorAll('.menubar .dropdown .item > span'))
        if (/^(Open Left|Open Right|Save|Share)$/.test(label.textContent)) label.textContent += '…'
    },
    teardown: (page) => page.keyboard.press('Escape')
  },
  {
    id: 'tool-names',
    setup: async (page) => {
      await showPanel(page, 'tools')
      await page.locator('.menubar > .menu > button', { hasText: 'Tools' }).click()
      await page.locator('.menubar .dropdown .submenu > .item', { hasText: 'Inspect' }).hover()
      await page.waitForTimeout(300)
    },
    clip: async () => ({ x: 0, y: 0, width: 660, height: 500 }),
    marks: () => [
      window.spot(1, '.menubar .dropdown.flyout .item'),
      window.spot(
        2,
        [...document.querySelectorAll('.tt-tile')].filter((tile) =>
          /^(JWT|Regex)$/.test(tile.textContent.trim())
        )
      ),
      window.spot(3, '.menubar .dropdown .submenu > .item', /^Secure$/),
      window.spot(3, '.tt-head', /^Secure/)
    ],
    patch: () => {
      for (const label of document.querySelectorAll('.menubar .dropdown .item > span')) {
        if (label.textContent === 'JWT Decode') label.textContent = 'JWT'
        if (label.textContent === 'Regex Tester') label.textContent = 'Regex'
        if (label.textContent === 'Secure') label.textContent = 'Secure & Apply'
      }
    },
    teardown: (page) => page.keyboard.press('Escape')
  },
  {
    id: 'danger-menu',
    parts: [
      {
        setup: async (page) => {
          await openSnippets(page, ['Feature flags', 'Backfill script'])
          await page.locator('.diff-tabs .tab').first().click({ button: 'right' })
          await page.waitForTimeout(250)
          await page.mouse.move(900, 640)
        },
        clip: (page) => boxOf(page, '.ctx'),
        marks: () => [window.spot(1, '.ctx .ctx-item.danger')],
        patch: () => {
          const all = document.querySelector('.ctx .ctx-item.danger')
          all.style.color = 'var(--danger-ink)'
          all.style.fontWeight = '400'
        },
        teardown: (page) => page.keyboard.press('Escape')
      },
      {
        setup: async (page) => {
          await showPanel(page, 'snippets')
          await page.locator('.snippets-section .row').nth(1).click({ button: 'right' })
          await page.waitForTimeout(250)
          await page.mouse.move(900, 640)
        },
        clip: (page) => boxOf(page, '.rcm'),
        marks: () => [window.spot(2, '.rcm .rcm-danger')],
        patch: () => {},
        teardown: (page) => page.keyboard.press('Escape')
      }
    ]
  },
  {
    id: 'no-match',
    parts: ['home', 'diffs', 'tools', 'keys'].map((panel) => ({
      setup: noMatchIn(panel),
      clip: async () => TALL,
      marks: () => [
        window.spot(1, '.home-empty'),
        window.spot(2, '.keys-panel p', /^No key matches/)
      ],
      patch: () => {
        const odd =
          document.querySelector('.home-empty') ??
          [...document.querySelectorAll('.keys-panel p')].find((each) =>
            /^No key matches/.test(each.textContent.trim())
          )
        if (odd) odd.outerHTML = window.shared
      },
      teardown: clearSearch
    }))
  },
  {
    id: 'panel-headers',
    parts: ['diffs', 'snippets', 'tools', 'keys'].map((panel) => ({
      setup: async (page) => {
        await showPanel(page, panel)
        await rest(page)
      },
      clip: async () => TALL,
      marks: () => [
        window.spot(1, '.usb-scroll .section-head'),
        window.spot(2, '.usb-star'),
        window.spot(3, '.trusted-head h3')
      ],
      patch: () => {
        for (const head of document.querySelectorAll('.usb-scroll .section-head'))
          head.style.minHeight = 'var(--control-h-sm)'
        document.querySelector('.usb-star')?.remove()
        const count = document.querySelector('.trusted-head .count')
        if (count) {
          count.classList.add('count-chip')
          count.style.marginLeft = 'var(--space-2)'
        }
      }
    }))
  },
  {
    id: 'search-taglist',
    setup: async (page) => {
      await showPanel(page, 'snippets')
      await search(page).click()
      await search(page).fill('config')
      await rest(page)
    },
    clip: async () => SIDE,
    marks: () => [window.spot(1, '.scope-list')],
    patch: () => {
      document.querySelector('.scope-list').style.display = 'none'
    },
    teardown: clearSearch
  },
  {
    id: 'history-empty',
    setup: async (page) => {
      await openSnippets(page, ['Backfill script'])
      await snippetMoreMenu(page).click()
      await page.getByRole('menuitem', { name: 'History' }).click()
      await page.waitForTimeout(700)
      await rest(page)
    },
    clip: async () => ({ x: 720, y: 60, width: 560, height: 420 }),
    marks: () => [window.spot(1, '.hist-diff .monaco-diff-editor')],
    patch: () => {
      document.querySelector('.hist-diff').style.display = 'none'
    }
  },
  {
    id: 'save-button',
    stack: 'down',
    parts: [
      {
        setup: async (page, _ids, app) => {
          await showPanel(page, 'home')
          await openJsonPair(page, app)
          await rest(page)
        },
        clip: async () => ({ x: 840, y: 29, width: 440, height: 31 }),
        marks: () => [],
        patch: () => {}
      },
      {
        setup: async (page, _ids, app) => {
          await showPanel(page, 'home')
          await openJsonPair(page, app)
          await page.evaluate(() => {
            window.shared = document.querySelector('.toolbar [data-action="save"] svg').outerHTML
          })
          await openSnippets(page, ['Backfill script'])
          await page
            .locator('.snippet-doc:visible .editor-area')
            .click({ position: { x: 90, y: 14 } })
          await page.keyboard.type('# ')
          await rest(page)
        },
        clip: async () => ({ x: 840, y: 29, width: 440, height: 31 }),
        marks: () => [window.spot(1, '.toolbar [data-tour="snippet-save"]')],
        patch: () => {
          const save = document.querySelector('.toolbar [data-tour="snippet-save"]')
          const holder = document.createElement('span')
          holder.innerHTML = window.shared
          save.prepend(holder.firstChild)
        }
      }
    ]
  },
  {
    id: 'image-export',
    setup: async (page, ids, app) => {
      await showPanel(page, 'home')
      await openJsonPair(page, app)
      await openDialog('image-export')(page, ids)
      await page.locator('.dialog .shot img').waitFor()
      await rest(page)
    },
    clip: (page) => boxOf(page, '.dialog'),
    marks: () => [window.spot(1, '.export-actions .btn')],
    patch: () => {
      const row = document.querySelector('.export-actions')
      row.style.display = 'flex'
      row.style.justifyContent = 'flex-end'
    }
  },
  {
    id: 'settings-headings',
    setup: openDialog('settings-tours'),
    clip: async () => PANE,
    marks: () => [window.spot(1, '.ts-sub', /^After/i), window.spot(1, '.ts-sub', /^Daily/i)],
    patch: () => {
      const title = getComputedStyle(document.querySelector('.tours-settings > h4'))
      for (const sub of document.querySelectorAll('.ts-sub')) {
        sub.style.cssText = `font-size:${title.fontSize};font-weight:${title.fontWeight};color:${'var(--text)'};text-transform:none;letter-spacing:normal;margin:var(--space-4) 0 var(--space-1);`
      }
    }
  },
  {
    id: 'backups-prune',
    setup: openDialog('settings-storage'),
    clip: async () => ({ ...PANE, height: 440 }),
    marks: () => [window.spot(1, '.prune')],
    patch: () => {
      const label = document.querySelector('.prune .seg-label')
      label.textContent = 'Delete backups older than'
      label.style.cssText =
        'text-transform:none;letter-spacing:normal;font-size:var(--font-md);font-weight:400;color:var(--text);'
      const act = document.querySelector('.prune > .btn')
      if (/Nothing/.test(act.textContent)) act.textContent = 'None that old'
    }
  },
  {
    id: 'claude-pane',
    setup: openDialog('settings-claude'),
    clip: async () => ({ ...PANE, height: 220 }),
    marks: () => [window.spot(1, '.claude-settings .setting-toggle > *')],
    patch: () => {
      const toggle = document.querySelector('.claude-settings .setting-toggle')
      toggle.querySelector('span').textContent = 'Let Claude apps connect'
      const note = document.createElement('p')
      note.className = 'setting-note'
      note.textContent =
        'Claude can read the snippets and saved diffs you allow. Your Claude app sends what it reads to Anthropic.'
      toggle.after(note)
    }
  },
  {
    id: 'regex-flags',
    setup: async (page) => {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').textTool = a`, 'regex')
      await page.waitForTimeout(300)
      const boxes = page.locator('.dialog .tre-field, .dialog textarea')
      await page.locator('.dialog .tre-pat input').fill('(\\w+)@(\\w+)\\.com')
      await page.locator('.dialog textarea').first().fill('ana@example.com, ben@example.com')
      await page.locator('.dialog h3').click()
      await boxes.first().waitFor()
      await rest(page)
    },
    clip: (page) => boxOf(page, '.dialog'),
    marks: () => [window.spot(1, '.tre-flag')],
    patch: () => {
      const names = {
        g: 'all matches',
        i: 'ignore case',
        m: 'multiline',
        s: 'dot matches newline',
        u: 'unicode',
        y: 'sticky'
      }
      for (const flag of document.querySelectorAll('.tre-flag')) {
        const letter = flag.textContent.trim()
        flag.style.cssText =
          'width:auto;padding:0 var(--space-2);font-family:inherit;display:inline-flex;align-items:center;gap:var(--space-1);white-space:nowrap;'
        flag.textContent = ''
        const key = document.createElement('span')
        key.style.fontFamily = 'var(--font-mono)'
        key.textContent = letter
        flag.append(key, names[letter])
      }
      document.querySelector('.tre-flags').style.flexWrap = 'wrap'
    }
  }
]

const partsOf = (finding) => finding.parts ?? [finding]
const nameOf = (finding, place) => (finding.parts ? `${finding.id}.${place}` : finding.id)

async function capture(page, name, part, state) {
  const themes = state === 'before' ? SHOWN : [...SHOWN, ...OTHERS]
  for (const theme of themes) {
    await setTheme(page, theme)
    const isShown = SHOWN.includes(theme)
    await page.screenshot({
      path: `${OUT}/${name}-${state}-${theme}.${isShown ? 'png' : 'jpg'}`,
      clip: scaled(await part.clip(page)),
      ...(isShown ? {} : { type: 'jpeg', quality: 72 })
    })
  }
}

const settle = async (page) => {
  await closeEveryDialog(page)
  await page.reload()
  await page.locator('.sidebar-nav').waitFor()
  await page.waitForTimeout(600)
}

async function renderPart(page, name, part, context) {
  await closeEveryDialog(page)
  await part.setup(page, context.ids, context.app)
  await setTheme(page, 'dark')
  await page.evaluate(installMarker)
  const clip = await part.clip(page)
  const spots = await page.evaluate(part.marks)
  for (const spot of spots.filter((each) => each.missing))
    console.log(`NO MARK ${name} #${spot.number}: ${spot.missing}`)
  const marks = spots
    .filter((each) => !each.missing)
    .map((each) => ({
      number: each.number,
      x: each.x - clip.x,
      y: each.y - clip.y,
      width: each.width,
      height: each.height
    }))
  await capture(page, name, part, 'before')
  await page.evaluate(part.patch)
  await page.waitForTimeout(150)
  await capture(page, name, part, 'after')
  await part.teardown?.(page)
  await settle(page)
  return {
    name,
    width: Math.min(clip.width, 1280 - clip.x),
    height: Math.min(clip.height, 800 - clip.y),
    marks
  }
}

const savedMarks = () => (existsSync(MARKS) ? JSON.parse(readFileSync(MARKS, 'utf8')) : {})

async function render(page, finding, context) {
  const parts = []
  for (const [place, part] of partsOf(finding).entries())
    parts.push(await renderPart(page, nameOf(finding, place), part, context))
  writeFileSync(
    MARKS,
    JSON.stringify(
      { ...savedMarks(), [finding.id]: { stack: finding.stack ?? 'across', parts } },
      null,
      1
    )
  )
}

test('fourth audit proposals: before and after', async ({ app, page }) => {
  test.setTimeout(2_400_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  const ids = await seedLibrary(page)
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(2)
  })
  await page.setViewportSize({ width: 2560, height: 1600 })
  for (const finding of FINDINGS) {
    if (ONLY && !ONLY.includes(finding.id)) continue
    try {
      await render(page, finding, { ids, app })
    } catch (error) {
      console.log(`FAILED ${finding.id}: ${String(error).split('\n').slice(0, 3).join(' | ')}`)
      await settle(page).catch(() => {})
    }
  }
})
