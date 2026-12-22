import {
  test as baseTest,
  freshProfileDir,
  showPanel,
  openSide,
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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 2026-12-17 fifth design audit: every finding as it stands, its problem spots measured,
// then patched on the live DOM. A finding may have several parts (joined on the host)
// and several Afters (one per alternative), each from a fresh setup.
const OUT = 'design/render/out/audit-1217e/ba'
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

const fitted = (box, pad) => ({
  x: Math.max(0, box.x - pad),
  y: Math.max(0, box.y - pad),
  width: Math.min(1280, box.width + pad * 2),
  height: Math.min(800, box.height + pad * 2)
})

const boxOf = async (target, selector, pad = 14) => {
  const box = await target.evaluate((chosen) => {
    const edge = [...document.querySelectorAll(chosen)].at(-1).getBoundingClientRect()
    return { x: edge.x, y: edge.y, width: edge.width, height: edge.height }
  }, selector)
  return fitted(box, pad)
}

// The dialog's width, from the top of one element to the bottom of another.
const spanOf = async (page, from, to, pad = 12) => {
  const box = await page.evaluate(
    ([first, last]) => {
      const sheet = [...document.querySelectorAll('.dialog')].at(-1).getBoundingClientRect()
      const top = document.querySelector(first).getBoundingClientRect().top
      const bottom = [...document.querySelectorAll(last)].at(-1).getBoundingClientRect().bottom
      return { x: sheet.x, y: top, width: sheet.width, height: bottom - top }
    },
    [from, to]
  )
  return fitted(box, pad)
}

const scaled = (clip) => ({
  x: clip.x * 2,
  y: clip.y * 2,
  width: Math.min(clip.width, 1280 - clip.x) * 2,
  height: Math.min(clip.height, 800 - clip.y) * 2
})

// Page-side: the union box of the elements a mark names, and helpers the patches share.
const installMarker = () => {
  window.spot = (number, chosen, text) => {
    const all = (
      typeof chosen === 'string' ? [...document.querySelectorAll(chosen)] : chosen
    ).filter(
      (each) =>
        each.getClientRects().length > 0 &&
        (text === undefined || text.test(each.textContent.trim()))
    )
    if (all.length === 0) return { number, missing: String(chosen) }
    const boxes = all.map((each) => each.getBoundingClientRect())
    const left = Math.min(...boxes.map((box) => box.left))
    const top = Math.min(...boxes.map((box) => box.top))
    const right = Math.max(...boxes.map((box) => box.right))
    const bottom = Math.max(...boxes.map((box) => box.bottom))
    return { number, x: left, y: top, width: right - left, height: bottom - top }
  }
  window.seen = (chosen) =>
    [...document.querySelectorAll(chosen)].filter((each) => each.getClientRects().length > 0)
  window.byText = (chosen, text) =>
    window.seen(chosen).find((each) => text.test(each.textContent.trim()))
  // A new node styled as its neighbour: scoped styles match on the data-v attribute.
  window.like = (model, tag, text = '') => {
    const made = document.createElement(tag)
    for (const attr of model.attributes)
      if (attr.name.startsWith('data-v-')) made.setAttribute(attr.name, '')
    made.textContent = text
    return made
  }
  window.fromHtml = (html) => {
    const holder = document.createElement('div')
    holder.innerHTML = html
    return holder.firstElementChild
  }
}

const openDialog = (id) => async (page, context) => {
  await closeEveryDialog(page)
  await dialogOpeners(context.ids)
    .find((opener) => opener.id === id)
    .open(page)
  await page.waitForTimeout(300)
}

const openTool = (tool) => async (page) => {
  await closeEveryDialog(page)
  await inStores(page, `st('ui').textTool = a`, tool)
  await page.waitForTimeout(350)
  await page.locator('.dialog h3').click()
  await page.mouse.move(1270, 790)
}

const newTab = async (page) => {
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
  await page.waitForTimeout(250)
}

const pair = (ext, left, right) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
  const paths = [join(dir, `before.${ext}`), join(dir, `after.${ext}`)]
  writeFileSync(paths[0], left)
  writeFileSync(paths[1], right)
  return paths
}

const openPair = async (page, app, paths) => {
  await newTab(page)
  await openSide(app, page, 'left', paths[0])
  await openSide(app, page, 'right', paths[1])
  await page.waitForTimeout(1100)
}

const TXT = ['alpha\nbeta\ngamma\ndelta\n', 'alpha\nBETA\ngamma\ndelta two\n']
const CSV = [
  'sku,name,price,stock\nA1,Widget,9.99,120\nB2,Gadget,24.50,40\nC3,Gizmo,5.00,0\n',
  'sku,name,price,stock\nA1,Widget,10.49,120\nB2,Gadget,24.50,35\nC3,Gizmo,5.00,0\nD4,Doohickey,3.25,300\n'
]
const MMD = [
  'flowchart TD\n  Ingest[Ingest] --> Validate{Valid?}\n  Validate -- yes --> Transform[Transform]\n  Validate -- no --> Reject[Reject]\n',
  'flowchart TD\n  Ingest[Ingest] --> Validate{Valid?}\n  Validate -- yes --> Enrich[Enrich]\n  Enrich --> Transform[Transform]\n  Validate -- no --> Quarantine[Quarantine]\n'
]

const rest = async (page) => {
  await page.mouse.move(900, 640)
  await page.waitForTimeout(250)
}
const escape = (page) => page.keyboard.press('Escape')
const PANE = { x: 262, y: 100, width: 760, height: 190 }
const BAND = { x: 312, y: 660, width: 968, height: 140 }
const stepperKept = async (page, app) => {
  await openPair(page, app, pair('txt', ...TXT))
  await page.evaluate(() => {
    window.shared = [...document.querySelectorAll('.change-steps')].at(-1).outerHTML
  })
}
const addStepper = () => {
  const band = window.seen('.status-band')[0]
  const steps = window.fromHtml(window.shared)
  steps.classList.remove('band-end')
  steps.style.marginLeft = 'var(--space-4)'
  steps.querySelector('.change-place').textContent = 'Change 1 of 3'
  band.append(steps)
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

const firstDiffExport = async (page) => {
  await showPanel(page, 'diffs')
  const row = page.locator('li.diff').first()
  await row.hover()
  await row.getByRole('button', { name: 'Export as image' }).click()
}
const exportHeld = async (page) => {
  await closeEveryDialog(page)
  await showPanel(page, 'diffs')
  await inStores(
    page,
    `st('vault').load = () => new Promise((done) => { window.release = () => done(null) })`
  )
  await firstDiffExport(page)
  await page.locator('.dialog .shot').waitFor()
  await rest(page)
}
const receivedShown = async (page) => {
  await showPanel(page, 'diffs')
  await page.locator('.usb-panel').getByText('Received').first().click()
  await page.waitForTimeout(400)
}
const diffRowMenu = async (page) => {
  await showPanel(page, 'diffs')
  await page.locator('li.diff').first().click({ button: 'right' })
  await page.waitForTimeout(250)
  await page.mouse.move(900, 640)
}
const FINDINGS = [
  {
    id: 'settings-cancel',
    setup: async (page, context) => {
      await openDialog('settings-behaviour')(page, context)
      await page.locator('.settings-behaviour .setting-toggle').nth(2).click()
      await rest(page)
    },
    clip: async () => ({ x: 700, y: 640, width: 540, height: 120 }),
    marks: () => [window.spot(1, '.dialog-actions .btn-ghost')],
    patch: () => {
      window.seen('.dialog-actions .btn-ghost')[0].textContent = 'Cancel'
    }
  },
  {
    id: 'reveal-names',
    parts: [
      {
        setup: openDialog('settings-storage'),
        clip: async () => ({ x: 262, y: 100, width: 560, height: 150 }),
        marks: () => [window.spot(1, '.folder-actions .btn', /^Reveal$/)],
        patch: () => {
          window.byText('.folder-actions .btn', /^Reveal$/).textContent = 'Show in folder'
        }
      },
      {
        setup: openDialog('error-report'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(1, '.dialog .btn', /^Reveal log$/)],
        patch: () => {
          window.byText('.dialog .btn', /^Reveal log$/).textContent = 'Show log in folder'
        }
      },
      {
        setup: diffRowMenu,
        clip: (page) => boxOf(page, '.rcm'),
        marks: () => [window.spot(2, '.rcm .ctx-item', /^Show in Folder$/)],
        patch: () => {},
        teardown: escape
      }
    ]
  },
  {
    id: 'share-key',
    variants: ['a', 'b'],
    parts: [
      {
        setup: async (page, context) => {
          await openDialog('share-key')(page, context)
          await page.locator('.dialog input[type="text"]').fill('')
          await rest(page)
        },
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [
          window.spot(1, '.dialog-actions .btn'),
          window.spot(2, '.dialog .key-name-hint')
        ],
        patch: {
          a: () => {
            const hint = window.seen('.dialog .key-name-hint')[0]
            const count = hint.querySelector('.count')
            const word = window.like(count, 'span', 'Name your key to share it')
            word.style.cssText = 'margin-right:auto;color:var(--text-meta)'
            hint.prepend(word)
            const row = window.seen('.dialog-actions')[0]
            row.prepend(window.byText('.dialog-actions .btn', /^Email$/))
          },
          b: () => {
            for (const button of window.seen('.dialog-actions .btn')) button.disabled = false
            const row = window.seen('.dialog-actions')[0]
            row.prepend(window.byText('.dialog-actions .btn', /^Email$/))
            const said = [...document.querySelectorAll('.dialog .key-name-hint *')].find(
              (leaf) => leaf.childElementCount === 0 && /Add a name first/.test(leaf.textContent)
            )
            said.style.color = 'var(--danger-ink)'
            const field = document.querySelector('.dialog input[type="text"]')
            const box = field.closest('.ghost-field') ?? field
            box.style.borderColor = 'var(--danger-border)'
          }
        },
        alt: {
          b: {
            setup: async (page, context) => {
              await openDialog('share-key')(page, context)
              await page.locator('.dialog input[type="text"]').fill('x')
              await page.locator('.dialog input[type="text"]').fill('')
              await rest(page)
            }
          }
        }
      },
      {
        setup: async (page) => {
          await showPanel(page, 'keys')
          await rest(page)
        },
        clip: async () => ({ x: 0, y: 104, width: 312, height: 130 }),
        marks: () => [window.spot(3, '.key-card .key-actions')],
        patch: () => {}
      }
    ]
  },
  {
    id: 'security-submenu',
    setup: async (page) => {
      await page.locator('.menubar > .menu > button', { hasText: 'Security' }).click()
      await page.locator('.menubar .dropdown .submenu > .item', { hasText: 'Trusted Keys' }).hover()
      await page.waitForTimeout(300)
    },
    clip: async () => ({ x: 130, y: 0, width: 420, height: 150 }),
    marks: () => [
      window.spot(1, '.menubar .dropdown .submenu > .item', /^Trusted Keys$/),
      window.spot(1, '.menubar .dropdown.flyout .item')
    ],
    patch: () => {
      const sub = window.byText('.menubar .dropdown > .submenu', /^Trusted Keys/)
      const flat = sub.querySelector('.dropdown.flyout .item').cloneNode(true)
      sub.replaceWith(flat)
    },
    teardown: escape
  },
  {
    id: 'key-pictures',
    setup: async (page) => {
      await showPanel(page, 'keys')
      await rest(page)
    },
    clip: async () => ({ x: 0, y: 104, width: 312, height: 540 }),
    marks: () => [window.spot(1, '.key-card .identicon'), window.spot(2, '.keys-panel li.key')],
    patch: () => {
      const own = document.querySelector('.key-card .identicon')
      for (const row of document.querySelectorAll('.keys-panel li.key')) {
        const hex = row.querySelector('.fingerprint').textContent.replace(/\s/g, '')
        const picture = own.cloneNode(true)
        picture.style.cssText = 'width:34px;height:34px;flex:none;padding:5px;align-self:center'
        ;[...picture.children].forEach((cell, place) => {
          const column = Math.min(place % 5, 4 - (place % 5))
          const bit = parseInt(hex[Math.floor(place / 5) * 3 + column], 16)
          cell.className = bit % 2 === 0 ? 'on' : ''
        })
        row.prepend(picture)
      }
    }
  },
  {
    id: 'keys-row-menu',
    setup: async (page) => {
      await diffRowMenu(page)
      await page.evaluate(() => {
        window.shared = document.querySelector('.rcm').outerHTML
      })
      await escape(page)
      await showPanel(page, 'keys')
      await page.locator('.keys-panel li.key').nth(1).hover()
      await page.waitForTimeout(250)
    },
    clip: async () => ({ x: 0, y: 270, width: 420, height: 250 }),
    marks: () => [window.spot(1, '.keys-panel li.key:nth-child(2) .key-acts')],
    patch: () => {
      const row = document.querySelectorAll('.keys-panel li.key')[1]
      const menu = window.fromHtml(window.shared)
      const items = [...menu.querySelectorAll('.ctx-item')]
      const icons = [
        row.querySelector('.key-acts svg'),
        row.querySelector('.mail svg'),
        document.querySelector('.key-card .key-actions .btn:nth-child(2) svg')
      ]
      ;['Rename', 'Edit Email', 'Copy Fingerprint'].forEach((label, place) => {
        items[place].classList.remove('hot')
        items[place].querySelector('svg').replaceWith(icons[place].cloneNode(true))
        items[place].querySelector('.ctx-label').textContent = label
      })
      for (const extra of items.slice(3, -1)) extra.remove()
      items.at(-1).querySelector('.ctx-label').textContent = 'Remove…'
      menu.style.left = '150px'
      menu.style.top = '368px'
      document.body.append(menu)
      row.querySelector('.key-acts').style.display = 'none'
    }
  },
  {
    id: 'change-stepping',
    stack: 'down',
    parts: [
      {
        setup: async (page, context) => {
          await openPair(page, context.app, pair('txt', ...TXT))
          await rest(page)
        },
        clip: async () => BAND,
        marks: () => [window.spot(1, '.change-steps')],
        patch: () => {}
      },
      {
        setup: async (page, context) => {
          await stepperKept(page, context.app)
          await openPair(page, context.app, pair('csv', ...CSV))
          await rest(page)
        },
        clip: async () => BAND,
        marks: () => [window.spot(2, '.status-band')],
        patch: addStepper
      },
      {
        setup: async (page, context) => {
          await stepperKept(page, context.app)
          await openPair(page, context.app, pair('mmd', ...MMD))
          await page.waitForTimeout(900)
          await rest(page)
        },
        clip: async () => BAND,
        marks: () => [window.spot(3, '.status-band')],
        patch: addStepper
      }
    ]
  },
  {
    id: 'view-menu',
    setup: async (page) => {
      await showPanel(page, 'home')
      await page.locator('.menubar > .menu > button', { hasText: 'View' }).click()
      await page.waitForTimeout(250)
    },
    clip: async () => ({ x: 80, y: 0, width: 300, height: 300 }),
    marks: () => {
      const items = window.seen('.menubar .dropdown .item')
      return [
        window.spot(1, items, /^Toggle Sidebar/),
        window.spot(2, items, /^Toggle Light\/Dark Theme/),
        window.spot(3, items, /^Quick Look-up$/)
      ]
    },
    patch: () => {
      const label = (text) => window.byText('.menubar .dropdown .item > span', text)
      label(/^Toggle Sidebar$/).textContent = 'Hide Sidebar'
      label(/^Toggle Light\/Dark Theme$/).textContent = 'Switch to Light Theme'
      const keys = document.querySelector('.menubar .dropdown .item kbd').cloneNode(true)
      keys.textContent = 'Ctrl+Alt+Space'
      label(/^Quick Look-up$/).after(keys)
    },
    teardown: escape
  },
  {
    id: 'load-file',
    setup: async (page) => {
      await newTab(page)
      await enterPasteMode(page)
      await rest(page)
    },
    clip: async () => ({ x: 312, y: 60, width: 968, height: 130 }),
    marks: () => window.seen('.paste .pane-head .link').map((link) => window.spot(1, [link])),
    patch: () => {
      for (const link of window.seen('.paste .pane-head .link')) link.className = 'btn btn-sm'
    }
  },
  {
    id: 'tool-options',
    stack: 'down',
    parts: [
      {
        setup: openTool('uuid'),
        clip: (page) => spanOf(page, '.tu-top', '.tu-opts'),
        marks: () => [
          window.spot(1, '.tu-opts .seg'),
          window.spot(2, '.tu-in'),
          window.spot(3, '.tu-badge')
        ],
        patch: () => {
          window.relabel([
            ['lower', 'Lower'],
            ['UPPER', 'Upper'],
            ['canonical', 'Canonical'],
            ['urn', 'URN']
          ])
          document.querySelector('.tu-in').placeholder = 'Paste or generate a UUID'
          document.querySelector('.tu-badge').style.cssText =
            'color:var(--text-meta);border-color:var(--field-edge);background:transparent'
        }
      },
      {
        setup: openTool('epoch'),
        clip: (page) => spanOf(page, '.te-now', '.te-lane-k'),
        marks: () => [
          window.spot(1, '.te-controls .seg'),
          window.spot(3, '.te-now-l'),
          ...window.seen('.te-lane-k').map((caption) => window.spot(3, [caption]))
        ],
        patch: () => {
          window.relabel([
            ['seconds', 'Seconds'],
            ['millis', 'Milliseconds']
          ])
          for (const label of window.seen('.te-now-l, .te-lane-k, .te-now-l svg, .te-lane-k svg'))
            label.style.setProperty('color', 'var(--text-meta)', 'important')
        }
      },
      {
        setup: openTool('lines'),
        clip: (page) => spanOf(page, '.tln-checks', '.tln-bh'),
        marks: () => [
          window.spot(2, '.tln-build .tln-row:nth-child(2) .tln-field'),
          window.spot(2, '.tln-build .tln-row:nth-child(3) .tln-field'),
          window.spot(3, '.tln-count'),
          window.spot(4, '.tln-build .tln-row:nth-child(3)')
        ],
        patch: () => {
          const fields = [...document.querySelectorAll('.tln-field')]
          const words = ['Split by, e.g. ", " (blank = lines)', 'Find', 'Replace with', 'Prefix']
          words.forEach((word, place) => (fields[place].placeholder = word))
          fields[4].placeholder = 'Suffix'
          fields[5].placeholder = 'Join with, e.g. ,'
          document.querySelector('.tln-count').style.color = 'var(--text-meta)'
          const build = document.querySelector('.tln-build')
          const rows = [...build.querySelectorAll('.tln-row')]
          const between = getComputedStyle(rows[1]).columnGap
          build.style.display = 'grid'
          build.style.gridTemplateColumns = 'repeat(3, minmax(0, 1fr)) max-content'
          build.style.columnGap = between
          build.style.alignItems = 'center'
          for (const row of rows) row.style.display = 'contents'
          for (const field of build.querySelectorAll('.tln-field')) field.style.width = '100%'
          rows[0].querySelector('.tln-field').style.gridColumn = '1 / -1'
          const kinds = rows[1].querySelector('.seg')
          kinds.style.display = 'flex'
          kinds.style.width = '100%'
          kinds.parentElement.style.width = '100%'
          for (const kind of kinds.children) kind.style.flex = '1'
        }
      },
      {
        setup: openTool('regex'),
        clip: (page) => spanOf(page, '.tre-pat', '.tre-flags'),
        marks: () => [window.spot(1, '.tre-flag'), window.spot(2, '.tre-pat .tre-field')],
        patch: () => {
          for (const flag of document.querySelectorAll('.tre-flag')) {
            const word = flag.lastChild
            word.textContent = ` ${word.textContent.trim().replace(/^./, (first) => first.toUpperCase())}`
          }
          document.querySelector('.tre-pat .tre-field').placeholder = 'Pattern'
        }
      }
    ]
  },
  {
    id: 'behaviour-label',
    setup: openDialog('settings-behaviour'),
    clip: async () => PANE,
    marks: () => [window.spot(1, '.settings-behaviour .setting-toggle:last-of-type')],
    patch: () => {
      const toggle = [...document.querySelectorAll('.settings-behaviour .setting-toggle')].at(-1)
      toggle.querySelector('span').textContent = 'Maximize tool and snippet windows'
      const note = document.querySelector('.settings-behaviour .setting-note').cloneNode(true)
      note.textContent = 'Off: each window opens at the size you left it.'
      toggle.after(note)
    }
  },
  {
    id: 'quicklook-pane',
    setup: openDialog('settings-shortcuts'),
    clip: async () => ({ ...PANE, width: 950, height: 220 }),
    marks: () => [
      window.spot(1, '.settings-pane .dialog-note'),
      window.spot(2, '.shortcut-capture'),
      window.spot(3, '.settings-pane .setting-toggle')
    ],
    patch: () => {
      const intro = document.querySelector('.settings-pane .dialog-note')
      intro.textContent =
        'A floating search for any snippet or saved diff. It works while Diff Bro is minimized.'
      const field = document.querySelector('.shortcut-capture')
      const name = window.like(intro, 'span', 'Shortcut')
      name.style.cssText = 'display:block;margin-bottom:var(--space-1);color:var(--text)'
      field.before(name)
      const hint = window.like(intro, 'p', 'Click the field, then press the keys.')
      hint.className = 'setting-note'
      hint.style.margin = 'var(--space-1) 0 var(--space-3)'
      field.after(hint)
      const compact = window.like(intro, 'p', 'Opens as the search field alone. ↓ shows the list.')
      compact.className = 'setting-note'
      compact.style.marginLeft = 'calc(var(--space-4) + var(--space-2))'
      document.querySelector('.settings-pane .setting-toggle').after(compact)
    }
  },
  {
    id: 'tools-palette',
    variants: ['a', 'b'],
    setup: async (page) => {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').openToolsPalette()`)
      await page.waitForTimeout(350)
    },
    clip: (page) => boxOf(page, '.cp'),
    marks: () => [window.spot(1, '.cp-search')],
    patch: { a: () => {}, b: () => {} },
    alt: {
      a: {
        setup: async (page) => {
          await closeEveryDialog(page)
          await inStores(page, `st('ui').$patch({ paletteScope: 'all', showCommandPalette: true })`)
          await page.locator('.cp-input').fill('regex')
          await page.waitForTimeout(350)
        }
      },
      b: {
        setup: async (page) => {
          await closeEveryDialog(page)
          await showPanel(page, 'home')
          await page.locator('.menubar > .menu > button', { hasText: 'Tools' }).click()
          await page.waitForTimeout(250)
        },
        clip: async () => ({ x: 190, y: 0, width: 300, height: 230 }),
        patch: () => {
          const list = window.seen('.menubar .dropdown')[0]
          const first = list.querySelector('.item')
          const row = first.cloneNode(false)
          row.removeAttribute('aria-haspopup')
          row.removeAttribute('aria-expanded')
          row.append(window.like(first.querySelector('span'), 'span', 'Search Tools…'))
          const rule = window.like(first, 'div')
          rule.className = 'sep'
          list.prepend(row, rule)
        },
        teardown: escape
      }
    }
  },
  {
    id: 'claude-note',
    setup: openDialog('settings-claude'),
    clip: async () => ({ ...PANE, height: 130 }),
    marks: () => [window.spot(1, '.claude-settings .setting-note')],
    patch: () => {
      document.querySelector('.claude-settings .setting-note').textContent =
        'Once on, you choose which snippets and saved diffs Claude can read. Your Claude app sends what it reads to Anthropic.'
    }
  },
  {
    id: 'export-expired',
    setup: exportHeld,
    clip: async () => ({ x: 160, y: 29, width: 1120, height: 680 }),
    marks: () => [window.spot(1, '.dialog')],
    act: async (page) => {
      await page.evaluate(() => window.release())
      await page.locator('.notice').first().waitFor()
      await page.evaluate(() => {
        const shown = document.querySelector('.notice')
        const box = shown.getBoundingClientRect()
        const kept = shown.cloneNode(true)
        kept.style.cssText = `position:fixed;left:${String(box.left)}px;top:${String(box.top)}px;width:${String(box.width)}px;margin:0;transform:none;animation:none;z-index:99`
        document.body.append(kept)
        shown.style.visibility = 'hidden'
      })
    }
  },
  {
    id: 'export-warning',
    parts: [
      {
        setup: exportHeld,
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(1, '.shot-frame > .dialog-note')],
        patch: () => {}
      },
      {
        setup: async (page) => {
          await closeEveryDialog(page)
          await firstDiffExport(page)
          await page.locator('.dialog .shot img').waitFor()
          await inStores(
            page,
            `const e = st('imageExport'); e.picture = { ...e.picture, isTruncated: true }`
          )
          await rest(page)
        },
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [
          window.spot(1, '.shot-frame > .dialog-note:not(.warn)'),
          window.spot(2, '.shot-frame > .dialog-note.warn')
        ],
        patch: () => {
          const frame = document.querySelector('.shot-frame')
          frame.append(frame.querySelector('.dialog-note:not(.warn)'))
        }
      }
    ]
  },
  {
    id: 'bell-hover',
    setup: async (page) => {
      await inStores(page, `const l = st('lan'); l.offers = a; l.offerQueue = []`, OFFERS)
      await page.waitForTimeout(300)
      await page.getByTestId('lan-bell').click()
      await page.locator('.notifications .card').first().hover()
      await page.waitForTimeout(250)
    },
    clip: async () => ({ x: 880, y: 29, width: 400, height: 270 }),
    marks: () => [
      window.spot(1, '.notifications .card:nth-of-type(2) .actions'),
      window.spot(2, '.notifications .card:nth-of-type(3)')
    ],
    patch: () => {
      for (const row of document.querySelectorAll('.notifications .card .actions'))
        row.style.display = 'flex'
    },
    teardown: async (page) => {
      await page.mouse.click(400, 500)
      await inStores(page, `st('lan').offers = []`)
    }
  },
  {
    id: 'pinned-favorites',
    variants: ['a', 'b'],
    parts: [
      {
        setup: async (page) => {
          await showPanel(page, 'home')
          await rest(page)
        },
        clip: async () => ({ x: 0, y: 104, width: 312, height: 110 }),
        marks: () => [window.spot(1, '.home-head', /^Pinned$/)],
        patch: { a: () => {}, b: () => window.relabel([['Pinned', 'Favorites']]) }
      },
      {
        setup: async (page) => {
          await showPanel(page, 'diffs')
          await rest(page)
        },
        clip: async () => ({ x: 0, y: 104, width: 312, height: 110 }),
        marks: () => [window.spot(2, '.ts-head', /^Favorites/)],
        patch: { a: () => window.relabel([['Favorites', 'Pinned']]), b: () => {} }
      },
      {
        setup: diffRowMenu,
        clip: (page) => boxOf(page, '.rcm'),
        marks: () => [window.spot(3, '.rcm .ctx-item', /^Unfavorite$/)],
        patch: { a: () => window.relabel([['Unfavorite', 'Unpin']]), b: () => {} },
        teardown: escape
      }
    ]
  },
  {
    id: 'received-row',
    setup: async (page) => {
      await receivedShown(page)
      await rest(page)
    },
    clip: async () => ({ x: 0, y: 104, width: 312, height: 160 }),
    marks: () => [window.spot(1, 'li.diff .from')],
    patch: () => window.senderWhole()
  },
  {
    id: 'received-open',
    stack: 'down',
    parts: [
      {
        setup: async (page) => {
          await receivedShown(page)
          await page.locator('li.diff .stack').first().click()
          await page.waitForTimeout(1200)
          await rest(page)
        },
        clip: async () => ({ x: 312, y: 29, width: 968, height: 110 }),
        marks: () => [window.spot(1, '.diff-tabs .tab.active')],
        patch: () => {}
      },
      {
        setup: async (page) => {
          await receivedShown(page)
          await page.locator('li.diff .stack').first().click()
          await page.waitForTimeout(1200)
          await rest(page)
        },
        clip: async () => ({ x: 312, y: 720, width: 968, height: 80 }),
        marks: () => [window.spot(2, '.status-band')],
        patch: () => {
          const row = document.querySelector('li.diff')
          const band = window.seen('.status-band')[0]
          const who = window.like(band.firstElementChild, 'span')
          who.style.cssText =
            'display:inline-flex;align-items:center;gap:var(--space-1);margin-left:var(--space-4)'
          who.append(
            row.querySelector('.from').textContent,
            row.querySelector('.trust-mark svg').cloneNode(true),
            ` · ${row.querySelector('.row-kind').textContent.split('·')[1].trim()}`
          )
          band.firstElementChild.after(who)
        }
      }
    ]
  },
  {
    id: 'tag-manage',
    parts: [
      {
        setup: async (page) => {
          await showPanel(page, 'snippets')
          await page.locator('.snippets-section .ts-head', { hasText: 'backend' }).first().hover()
          await page.waitForTimeout(250)
        },
        clip: async () => ({ x: 0, y: 104, width: 312, height: 220 }),
        marks: () => [window.spot(1, '.snippets-section .ts-head', /^backend/)],
        patch: () => {
          const head = window.byText('.snippets-section .ts-head', /^backend/)
          const more = window.seen('.section-head .btn')
          const dots = more.at(-1).querySelector('svg').cloneNode(true)
          const holder = window.like(head.querySelector('.ts-label'), 'span')
          holder.style.cssText =
            'display:inline-flex;align-items:center;justify-content:center;width:var(--chip-h);height:var(--chip-h);border-radius:var(--radius-sm);background:var(--btn-face-hover);color:var(--text);margin-left:var(--space-1)'
          holder.append(dots)
          head.append(holder)
        }
      },
      {
        setup: async (page) => {
          await showPanel(page, 'snippets')
          await page
            .locator('.snippets-section .ts-head', { hasText: 'backend' })
            .first()
            .click({ button: 'right' })
          await page.waitForTimeout(300)
          await rest(page)
        },
        clip: (page) => boxOf(page, '.manage', 44),
        marks: () => [window.spot(2, '.manage'), window.spot(3, '.manage .btn', /^Rename$/)],
        patch: () => {
          const sheet = document.querySelector('.manage')
          const last = window.byText('.manage .btn', /^Rename$/)
          const inset = Number.parseFloat(getComputedStyle(sheet).paddingRight)
          const over =
            last.getBoundingClientRect().right + inset - sheet.getBoundingClientRect().right
          if (over > 0) sheet.style.width = `${sheet.getBoundingClientRect().width + over}px`
        },
        teardown: async (page) => {
          await page.locator('.manage .dialog-close').click()
        }
      }
    ]
  }
]

// Page-side helpers that more than one patch calls, installed beside the marker.
const installPatches = () => {
  window.relabel = (pairs) => {
    for (const label of window.seen('.ctx-label, .ts-label, .home-head, .seg-opt'))
      for (const [from, to] of pairs) if (label.textContent.trim() === from) label.textContent = to
  }
  window.senderWhole = () => {
    for (const row of document.querySelectorAll('li.diff.external')) {
      row.querySelector('.from').style.cssText = 'flex:none;overflow:visible'
      const tags = [...row.querySelectorAll('.tag-word')]
      for (const tag of tags) tag.style.display = 'none'
      const more = row.querySelector('.tw-size')
      more.style.cssText = 'display:inline-block;flex:none;color:var(--text-meta)'
      more.dataset.more = `+${String(tags.length)}`
      if (getComputedStyle(more, '::after').content === 'none')
        more.textContent = `+${String(tags.length)}`
    }
  }
}

const partsOf = (finding) => finding.parts ?? [finding]
const variantsOf = (finding) => finding.variants ?? ['a']
const nameOf = (finding, place) => (finding.parts ? `${finding.id}.${place}` : finding.id)
const patchOf = (part, variant) =>
  part.alt?.[variant]?.patch ??
  (typeof part.patch === 'function' ? part.patch : part.patch?.[variant])

async function capture(page, name, clipOf, state) {
  const themes = state === 'before' ? SHOWN : [...SHOWN, ...OTHERS]
  for (const theme of themes) {
    await setTheme(page, theme)
    const isShown = SHOWN.includes(theme)
    await page.screenshot({
      path: `${OUT}/${name}-${state}-${theme}.${isShown ? 'png' : 'jpg'}`,
      clip: scaled(await clipOf(page)),
      ...(isShown ? {} : { type: 'jpeg', quality: 72 })
    })
  }
}

const settle = async (page) => {
  await closeEveryDialog(page).catch(() => {})
  await page.reload()
  await page.locator('.sidebar-nav').waitFor()
  await page.waitForTimeout(600)
}

const sizeOf = (clip) => [Math.min(clip.width, 1280 - clip.x), Math.min(clip.height, 800 - clip.y)]

async function ready(page, setup, context) {
  await closeEveryDialog(page)
  await setTheme(page, 'dark')
  await setup(page, context)
  await setTheme(page, 'dark')
  await page.evaluate(installMarker)
  await page.evaluate(installPatches)
}

async function measured(page, name, part) {
  const clip = await part.clip(page)
  const spots = await page.evaluate(part.marks)
  for (const spot of spots.filter((each) => each.missing))
    console.log(`NO MARK ${name} #${spot.number}: ${spot.missing}`)
  const marks = spots
    .filter((each) => !each.missing)
    .map((each) => ({ ...each, x: each.x - clip.x, y: each.y - clip.y }))
  return { size: sizeOf(clip), marks }
}

async function renderAfter(page, name, shape, variant) {
  if (shape.act) await shape.act(page)
  else await page.evaluate(patchOf(shape, variant))
  await page.waitForTimeout(150)
  await capture(page, name, shape.clip, `after-${variant}`)
  return sizeOf(await shape.clip(page))
}

async function beforeOf(page, name, part, context) {
  await ready(page, part.setup, context)
  const before = await measured(page, name, part)
  await capture(page, name, part.clip, 'before')
  return before
}

// An alternative with its own setup starts from a clean page, not from the Before's.
async function staged(page, part, variant, context) {
  const own = part.alt?.[variant]?.setup
  if (!own) return
  await part.teardown?.(page)
  await settle(page)
  await ready(page, own, context)
}

async function renderPart(page, name, part, context) {
  const sizes = {}
  let before = null
  for (const variant of context.variants) {
    const shape = { ...part, ...part.alt?.[variant] }
    if (before === null) before = await beforeOf(page, name, part, context)
    else await ready(page, part.setup, context)
    await staged(page, part, variant, context)
    sizes[variant] = await renderAfter(page, name, shape, variant)
    await shape.teardown?.(page)
    await settle(page)
  }
  return { name, width: before.size[0], height: before.size[1], marks: before.marks, sizes }
}

const savedMarks = () => (existsSync(MARKS) ? JSON.parse(readFileSync(MARKS, 'utf8')) : {})

async function render(page, finding, context) {
  const parts = []
  const variants = variantsOf(finding)
  for (const [place, part] of partsOf(finding).entries())
    parts.push(await renderPart(page, nameOf(finding, place), part, { ...context, variants }))
  writeFileSync(
    MARKS,
    JSON.stringify(
      { ...savedMarks(), [finding.id]: { stack: finding.stack ?? 'across', variants, parts } },
      null,
      1
    )
  )
}

const zoomed = async (app, page) => {
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(2)
  })
  await page.setViewportSize({ width: 2560, height: 1600 })
}

test('fifth audit proposals: before and after', async ({ app, page }) => {
  test.setTimeout(3_600_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  const ids = await seedLibrary(page)
  await zoomed(app, page)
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

const MERGE = {
  id: 'merge-toolbar',
  noSettle: true,
  setup: async (page) => {
    await page.locator('.merge-view').waitFor({ timeout: 30000 })
    await rest(page)
  },
  clip: async () => ({ x: 312, y: 29, width: 968, height: 130 }),
  marks: () => [
    window.spot(1, '.toolbar .group.actions'),
    window.spot(2, '.merge-end .btn-primary'),
    window.spot(3, '.merge-actions .btn', /^(Ours|Theirs|Both|Neither|All ours|All theirs)$/),
    window.spot(4, '.merge-actions .btn', /^All ours$/)
  ],
  patch: () => {
    document.querySelector('.toolbar .group.actions').style.display = 'none'
    const renamed = new Map([
      ['Ours', 'Yours'],
      ['All ours', 'All yours']
    ])
    for (const leaf of document.querySelectorAll('.content *')) {
      const word = renamed.get(leaf.textContent.trim())
      if (leaf.childElementCount === 0 && word) leaf.textContent = word
    }
    for (const head of document.querySelectorAll('.merge-head')) {
      const [name] = head.childNodes
      if (name.textContent.trim() === 'Ours') name.textContent = 'Yours '
    }
    const rule = document.querySelector('.toolbar .divider').cloneNode(true)
    rule.style.cssText = 'align-self:center;height:var(--chip-h);margin:0 var(--space-2)'
    document.querySelector('[data-testid="merge-all-ours"]').before(rule)
  }
}

test('fifth audit proposals: the merge view', async ({ app, page, profileDir }) => {
  test.skip(ONLY !== undefined && !ONLY.includes(MERGE.id))
  test.setTimeout(600_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-merge-'))
  const git = gitIn(dir)
  const file = join(dir, 'app.txt')
  git('init', '-q', '-b', 'main')
  mergeInConflict(git, (side) => writeFileSync(file, `one\n${side}\nthree\nfour\nfive ${side}\n`))
  await runMergetool(profileDir, dir, file)
  await zoomed(app, page)
  await ready(page, MERGE.setup, {})
  const before = await measured(page, MERGE.id, MERGE)
  await capture(page, MERGE.id, MERGE.clip, 'before')
  const size = await renderAfter(page, MERGE.id, MERGE, 'a')
  const part = {
    name: MERGE.id,
    width: before.size[0],
    height: before.size[1],
    marks: before.marks
  }
  writeFileSync(
    MARKS,
    JSON.stringify(
      {
        ...savedMarks(),
        [MERGE.id]: { stack: 'across', variants: ['a'], parts: [{ ...part, sizes: { a: size } }] }
      },
      null,
      1
    )
  )
})

const TOUR = [
  {
    setup: async (page) => {
      await page.locator('.sample-offer').waitFor()
      await rest(page)
    },
    clip: (page) => boxOf(page, '.sample-offer', 24),
    marks: () => [window.spot(1, '.so-actions .link-btn')],
    patch: () => {
      const [load, skip] = document.querySelectorAll('.so-actions .link-btn')
      load.className = 'btn btn-sm'
      skip.className = 'btn btn-sm btn-ghost'
      document.querySelector('.so-actions').style.cssText =
        'display:flex;justify-content:center;gap:var(--space-2)'
    }
  },
  {
    setup: async (page) => {
      await page.locator('.sample-offer').getByRole('button', { name: 'Load them for me' }).click()
      await page.locator('.coach-mark').waitFor()
      await rest(page)
    },
    clip: (page) => boxOf(page, '.coach-mark', 24),
    marks: () => [window.spot(2, '.cm-skip')],
    patch: () => {}
  }
]

test.describe('fresh install', () => {
  test.use({ isFreshInstall: true })
  test('fifth audit proposals: the tour', async ({ app, page }) => {
    test.skip(ONLY !== undefined && !ONLY.includes('tour-links'))
    test.setTimeout(600_000)
    mkdirSync(OUT, { recursive: true })
    await page.setViewportSize({ width: 1280, height: 800 })
    await zoomed(app, page)
    const parts = []
    for (const [place, step] of TOUR.entries()) {
      const name = `tour-links.${String(place)}`
      await step.setup(page)
      await setTheme(page, 'dark')
      await page.evaluate(installMarker)
      const before = await measured(page, name, step)
      await capture(page, name, step.clip, 'before')
      const size = await renderAfter(page, name, step, 'a')
      if (place === 0)
        await page.evaluate(() => {
          const [load, skip] = document.querySelectorAll('.so-actions .btn')
          load.className = 'link-btn'
          skip.className = 'link-btn'
        })
      parts.push({
        name,
        width: before.size[0],
        height: before.size[1],
        marks: before.marks,
        sizes: { a: size }
      })
    }
    writeFileSync(
      MARKS,
      JSON.stringify(
        { ...savedMarks(), 'tour-links': { stack: 'across', variants: ['a'], parts } },
        null,
        1
      )
    )
  })
})

test('fifth audit proposals: Quick Look compose', async ({ app, page }) => {
  test.skip(ONLY !== undefined && !ONLY.includes('ql-save'))
  test.setTimeout(600_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  const ids = await seedLibrary(page)
  void ids
  const disk = await page.evaluate(
    () => document.querySelector('.toolbar [data-action="save"] svg').outerHTML
  )
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    page.evaluate(() => window.api.quickLookToggle())
  ])
  await launcher.waitForLoadState('domcontentloaded')
  await launcher.locator('.ql-input').waitFor()
  await launcher.locator('.ql-add').click()
  await launcher.locator('.ql-compose').waitFor()
  await launcher
    .locator('.ql-compose-text')
    .fill('kubectl rollout restart deployment/api\nkubectl get pods -w')
  await launcher.waitForTimeout(500)
  const head = await launcher.evaluate(() => {
    const save = document.querySelector('.ql-compose-head .btn-primary').getBoundingClientRect()
    return { x: save.x, y: save.y, width: save.width, height: save.height }
  })
  const shoot = async (state, themes) => {
    for (const theme of themes) {
      await setTheme(page, theme)
      await launcher.waitForTimeout(300)
      const isShown = SHOWN.includes(theme)
      await launcher.screenshot({
        path: `${OUT}/ql-save-${state}-${theme}.${isShown ? 'png' : 'jpg'}`,
        clip: { x: 0, y: 0, width: 760, height: 150 },
        ...(isShown ? {} : { type: 'jpeg', quality: 80 })
      })
    }
  }
  await shoot('before', SHOWN)
  await launcher.evaluate((html) => {
    const holder = document.createElement('div')
    holder.innerHTML = html
    document.querySelector('.ql-compose-head .btn-primary svg').replaceWith(holder.firstChild)
  }, disk)
  await shoot('after-a', [...SHOWN, ...OTHERS])
  writeFileSync(
    MARKS,
    JSON.stringify(
      {
        ...savedMarks(),
        'ql-save': {
          stack: 'across',
          variants: ['a'],
          scale: 1,
          parts: [
            {
              name: 'ql-save',
              width: 760,
              height: 150,
              marks: [{ number: 1, ...head }],
              sizes: { a: [760, 150] }
            }
          ]
        }
      },
      null,
      1
    )
  )
})
