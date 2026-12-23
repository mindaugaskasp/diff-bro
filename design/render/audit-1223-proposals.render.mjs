import {
  test as baseTest,
  freshProfileDir,
  showPanel,
  openSide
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

// 2026-12-23 sixth design audit: every finding as it stands, its problem spots measured,
// then patched on the live DOM, with what changed measured again on the After.
const OUT = 'design/render/out/audit-1223/ba'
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
const rest = async (page) => {
  await page.mouse.move(900, 640)
  await page.waitForTimeout(250)
}
const partsOf = (finding) => finding.parts ?? [finding]
const variantsOf = (finding) => finding.variants ?? ['a']
const nameOf = (finding, place) => (finding.parts ? `${finding.id}.${place}` : finding.id)
const patchOf = (part, variant) =>
  part.alt?.[variant]?.patch ??
  (typeof part.patch === 'function' ? part.patch : part.patch?.[variant])

// What a patch touched: it tags each node with data-dk="<mark number>".
const tagged = () =>
  window.seen('[data-dk]').map((each) => window.spot(Number(each.dataset.dk), [each]))

const installExtras = () => {
  window.dk = (node, number = 1) => {
    node.dataset.dk = String(number)
    return node
  }
  window.each = (number, nodes) => nodes.map((node) => window.spot(number, [node]))
  window.kept = (name) => window.fromHtml(sessionStorage.getItem(name))
}

// A tooltip does not outlive a theme change: `again` summons it afresh and redoes the patch.
async function capture(page, name, state, { clip: clipOf, again }) {
  const themes = state === 'before' ? SHOWN : [...SHOWN, ...OTHERS]
  for (const theme of themes) {
    await setTheme(page, theme)
    if (again) await again(page)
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

async function ready(page, setup, context, hold) {
  await closeEveryDialog(page)
  await setTheme(page, 'dark')
  await setup(page, context)
  await setTheme(page, 'dark')
  await page.evaluate(installMarker)
  await page.evaluate(installExtras)
  if (hold) await hold(page)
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
  const patched = async () => {
    await shape.hold(page)
    await page.evaluate(patchOf(shape, variant))
  }
  if (shape.act) await shape.act(page)
  else await page.evaluate(patchOf(shape, variant))
  await page.waitForTimeout(150)
  await capture(page, name, `after-${variant}`, {
    clip: shape.clip,
    again: shape.hold ? patched : undefined
  })
  if (shape.hold) await setTheme(page, 'dark').then(patched)
  const clip = await shape.clip(page)
  const spots = await page.evaluate(shape.changed ?? tagged)
  for (const spot of spots.filter((each) => each.missing))
    console.log(`NO AFTER MARK ${name} #${spot.number}: ${spot.missing}`)
  const marks = spots
    .filter((each) => !each.missing)
    .map((each) => ({ ...each, x: each.x - clip.x, y: each.y - clip.y }))
  return { size: sizeOf(clip), marks }
}

async function beforeOf(page, name, part, context) {
  await ready(page, part.setup, context, part.hold)
  const before = await measured(page, name, part)
  await capture(page, name, 'before', { clip: part.clip, again: part.hold })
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
  const changed = {}
  let before = null
  for (const variant of context.variants) {
    const shape = { ...part, ...part.alt?.[variant] }
    if (before === null) before = await beforeOf(page, name, part, context)
    else await ready(page, part.setup, context, part.hold)
    await staged(page, part, variant, context)
    const after = await renderAfter(page, name, shape, variant)
    sizes[variant] = after.size
    changed[variant] = after.marks
    await shape.teardown?.(page)
    await settle(page)
  }
  return {
    name,
    width: before.size[0],
    height: before.size[1],
    marks: before.marks,
    sizes,
    changed
  }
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

const JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'

const fillTool = (tool, text) => async (page) => {
  await closeEveryDialog(page)
  await inStores(page, `st('ui').textTool = a`, tool)
  await page.waitForTimeout(350)
  await page
    .locator('.dialog textarea, .dialog input[type="text"], .dialog input:not([type])')
    .first()
    .fill(text, { timeout: 5000 })
  await page.waitForTimeout(400)
  await page.locator('.dialog h3').click()
  await page.mouse.move(1270, 790)
}

const keep = (page, name, selector) =>
  page.evaluate(
    ([key, chosen]) => sessionStorage.setItem(key, document.querySelector(chosen).outerHTML),
    [name, selector]
  )

// The union box of everything a selector matches, as a clip.
const unionOf = async (page, selector, pad = 14) => {
  const box = await page.evaluate((chosen) => {
    const boxes = [...document.querySelectorAll(chosen)]
      .filter((each) => each.getClientRects().length > 0)
      .map((each) => each.getBoundingClientRect())
    const left = Math.min(...boxes.map((edge) => edge.left))
    const top = Math.min(...boxes.map((edge) => edge.top))
    const right = Math.max(...boxes.map((edge) => edge.right))
    const bottom = Math.max(...boxes.map((edge) => edge.bottom))
    return { x: left, y: top, width: right - left, height: bottom - top }
  }, selector)
  return fitted(box, pad)
}

const openSnippet = (name) => async (page) => {
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row', { hasText: name }).first().click({ timeout: 5000 })
  await page.mouse.move(900, 500)
  await page.waitForTimeout(500)
}

const pairOpen = async (page, context) => {
  await openPair(page, context.app, pair('txt', ...TXT))
}
const summon = (selector) => async (page) => {
  await page.locator('.status-band, .editor-status').first().hover()
  await page.waitForTimeout(200)
  await page.locator(selector).first().hover()
  await page.locator('.tip-bubble').waitFor()
  await page.waitForTimeout(350)
}
const tipOf = (tip) => ({ setup: pairOpen, hold: summon(`.toolbar [data-tip^="${tip}"]`) })
const TIP_CLIP = async () => ({ x: 600, y: 0, width: 680, height: 96 })
const PANE = (page) => boxOf(page, '.settings-pane > section', 14)

const FINDINGS = [
  {
    id: 'tip-squeeze',
    ...tipOf('Save this diff'),
    clip: async () => ({ x: 960, y: 0, width: 320, height: 130 }),
    marks: () => [window.spot(1, '.tip-bubble')],
    patch: () => {
      const tip = document.querySelector('.tip-bubble')
      tip.style.cssText += ';width:max-content;left:auto;right:8px;transform:none'
      window.dk(tip)
    }
  },
  {
    id: 'tip-names',
    stack: 'down',
    parts: [
      {
        ...tipOf('Show just'),
        clip: TIP_CLIP,
        marks: () => [window.spot(1, '.tip-bubble')],
        patch: () => {
          const tip = document.querySelector('.tip-bubble')
          tip.textContent = 'Presentation mode (F5)'
          window.dk(tip)
        }
      },
      {
        ...tipOf('Split view'),
        clip: TIP_CLIP,
        marks: () => [window.spot(1, '.tip-bubble')],
        patch: () => {
          const tip = document.querySelector('.tip-bubble')
          tip.textContent = 'View options'
          window.dk(tip)
        }
      },
      {
        ...tipOf('Paste mode'),
        clip: TIP_CLIP,
        marks: () => [window.spot(2, '.tip-bubble')],
        patch: () => {}
      },
      {
        ...tipOf('Copy this diff'),
        clip: TIP_CLIP,
        marks: () => [window.spot(1, '.tip-bubble')],
        patch: () => {
          const tip = document.querySelector('.tip-bubble')
          tip.textContent = 'Copy as patch (Cmd+Shift+C)'
          window.dk(tip)
        }
      },
      {
        ...tipOf('Export this diff'),
        clip: TIP_CLIP,
        marks: () => [window.spot(1, '.tip-bubble')],
        patch: () => {
          const tip = document.querySelector('.tip-bubble')
          tip.textContent = 'Export as image'
          window.dk(tip)
        }
      }
    ]
  },
  {
    id: 'shortcut-notation',
    variants: ['a', 'b'],
    setup: openDialog('keyboard-shortcuts'),
    clip: (page) => boxOf(page, '.dialog'),
    marks: () => [
      window.spot(1, [window.byText('.dialog kbd', /⌥/)]),
      window.spot(2, [window.byText('.dialog kbd', /^Cmd\+Shift\+P$/)])
    ],
    patch: {
      a: () => {
        const key = window.byText('.dialog kbd', /⌥/)
        key.textContent = 'Alt+Space'
        window.dk(key)
      },
      b: () => {
        const glyph = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Cmd: '⌘', Tab: '⇥' }
        for (const key of window.seen('.dialog kbd')) {
          const words = key.textContent.trim()
          if (words.includes('⌥')) {
            key.textContent = '⌥Space'
            continue
          }
          const parts = words === 'Cmd++' ? ['Cmd', '+'] : words.split('+')
          const order = ['Ctrl', 'Alt', 'Shift', 'Cmd']
          const held = order.filter((name) => parts.includes(name))
          const rest = parts.filter((name) => !order.includes(name))
          key.textContent = [...held, ...rest].map((part) => glyph[part] ?? part).join('')
        }
        const mid = document.querySelector('.dialog').getBoundingClientRect()
        const half = mid.left + mid.width / 2
        const keys = window.seen('.dialog kbd')
        window.dk(
          keys.find((key) => key.getBoundingClientRect().left < half),
          1
        )
        window.dk(
          keys.find((key) => key.getBoundingClientRect().left > half),
          1
        )
      }
    },
    alt: {
      b: {
        changed: () => {
          const mid = document.querySelector('.dialog').getBoundingClientRect()
          const half = mid.left + mid.width / 2
          const keys = window.seen('.dialog kbd')
          return [
            window.spot(
              1,
              keys.filter((key) => key.getBoundingClientRect().left < half)
            ),
            window.spot(
              1,
              keys.filter((key) => key.getBoundingClientRect().left > half)
            )
          ]
        }
      }
    }
  },
  {
    id: 'shortcut-names',
    parts: [
      {
        setup: openDialog('keyboard-shortcuts'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [
          ...window.each(
            1,
            window
              .seen('.dialog .label')
              .filter((row) => /^Toggle|^Hide or show|^Switch between/.test(row.textContent))
          ),
          ...window.each(
            2,
            window
              .seen('.dialog .label')
              .filter(
                (row) =>
                  /\(/.test(row.textContent) ||
                  / \/ /.test(row.textContent) ||
                  /^UUID convert/.test(row.textContent)
              )
          ),
          ...window.each(
            3,
            window
              .seen('.dialog .label')
              .filter((row) =>
                /^(Open (left|right) file|Save diff|Share diff|Zoom the diff|Reset the diff)/.test(
                  row.textContent
                )
              )
          )
        ],
        patch: () => {
          const names = {
            'Open left file': ['Open left', 3],
            'Open right file': ['Open right', 3],
            'Open a file as a snippet': ['Open file as snippet', 3],
            'Save diff': ['Save', 3],
            'Share diff': ['Share', 3],
            'Toggle split view': ['Split view', 1],
            'Hide or show the sidebar': ['Hide sidebar', 1],
            'Toggle structure view': ['Structure view', 1],
            'Switch between light and dark theme': ['Switch to light theme', 1],
            'Presentation mode (Esc leaves)': ['Presentation mode', 2],
            'Zoom the diff in': ['Zoom in', 3],
            'Zoom the diff out': ['Zoom out', 3],
            'Reset the diff zoom': ['Reset zoom', 3],
            'Quick look-up (works app-wide)': ['Quick look-up', 2],
            'Base64 encode / decode': ['Base64', 2],
            'JSON format / validate': ['JSON', 2],
            'XML format / validate': ['XML', 2],
            'UUID convert': ['UUID', 2],
            'Lines (split, sort, replace)': ['Lines', 2],
            'Encrypt / decrypt text': ['Encrypt', 2]
          }
          for (const row of window.seen('.dialog .label')) {
            const next = names[row.textContent.trim()]
            if (!next) continue
            row.textContent = next[0]
            window.dk(row, next[1])
          }
        }
      },
      {
        setup: openDialog('tool-crypt'),
        clip: (page) => unionOf(page, '.dialog .dialog-header, .dialog .seg'),
        marks: () => [window.spot(4, '.dialog h3')],
        patch: () => {
          const title = document.querySelector('.dialog h3')
          title.textContent = 'Encrypt'
          window.dk(title, 4)
        }
      }
    ]
  },
  {
    id: 'tag-pill',
    setup: openDialog('diff-retag'),
    clip: (page) => boxOf(page, '.dialog'),
    marks: () => [window.spot(1, '.tagfield .tag-chip'), window.spot(2, '.suggest')],
    patch: () => {
      const chip = document.querySelector('.tagfield .tag-chip')
      const word = document.querySelector('.suggest .tag-word').cloneNode(true)
      word.querySelector('.tw-label').textContent = 'config'
      word.style.cssText = `--tc:${chip.style.getPropertyValue('--tc')};font-size:var(--font-md);color:var(--text)`
      const close = chip.querySelector('.x')
      close.style.color = 'var(--text-meta)'
      chip.replaceChildren(word, close)
      chip.style.cssText +=
        ';background:none;border-color:transparent;padding-inline:var(--space-1);gap:var(--space-1)'
      window.dk(chip)
    }
  },
  {
    id: 'placeholder-case',
    parts: [
      {
        setup: openDialog('save-diff'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(1, '.dialog .taginput')],
        patch: () => {
          const field = document.querySelector('.dialog .taginput')
          field.placeholder = 'Add a tag…'
          window.dk(field)
        }
      },
      {
        setup: openDialog('snippet-fill'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(2, '.fill-row input')],
        patch: () => {
          for (const field of window.seen('.fill-row input')) {
            field.placeholder = ''
            window.dk(field, 2)
          }
        },
        changed: () => [window.spot(2, '.fill-row input')]
      }
    ]
  },
  {
    id: 'confirm-close',
    parts: [
      {
        setup: async (page, context) => {
          await openDialog('paste-overwrite')(page, context)
          await keep(page, 'close', '.dialog .dialog-close')
          await openDialog('diff-delete')(page, context)
        },
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(1, '.dialog .dialog-header')],
        patch: () => {
          const close = window.kept('close')
          document.querySelector('.dialog .dialog-header').append(close)
          window.dk(close)
        }
      },
      {
        setup: async (page, context) => {
          await openDialog('paste-overwrite')(page, context)
          await keep(page, 'close', '.dialog .dialog-close')
          await openDialog('tab-close')(page, context)
        },
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(1, '.dialog .dialog-header')],
        patch: () => {
          const close = window.kept('close')
          document.querySelector('.dialog .dialog-header').append(close)
          window.dk(close)
        }
      },
      {
        setup: openDialog('paste-overwrite'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(2, '.dialog .dialog-close')],
        patch: () => {}
      }
    ]
  },
  {
    id: 'ack-words',
    parts: ['cli-blocked', 'lan-revoked', 'error-report'].map((id) => ({
      setup: openDialog(id),
      clip: (page) => boxOf(page, '.dialog'),
      marks: () => [window.spot(1, '.dialog-actions .btn-primary')],
      patch: () => {
        const done = document.querySelector('.dialog-actions .btn-primary')
        if (done.textContent.trim() !== 'OK') window.dk(done)
        done.textContent = 'OK'
      }
    }))
  },
  {
    id: 'label-dash',
    stack: 'down',
    parts: [
      {
        setup: openDialog('settings-email'),
        clip: async (page) => ({ ...(await PANE(page)), width: 480 }),
        marks: () => [
          window.spot(1, [window.byText('.settings-pane .field-label', /—/)]),
          window.spot(2, [window.byText('.settings-pane .setting-note', /filled in/)])
        ],
        patch: () => {
          const label = window.byText('.settings-pane .field-label', /—/)
          const note = window.like(
            window.byText('.settings-pane .setting-note', /filled in/),
            'p',
            'Prefilled into the message body.'
          )
          note.className = 'setting-note'
          label.textContent = 'Note'
          label.closest('label').after(note)
          window.dk(label)
          window.dk(note)
        }
      },
      {
        setup: openDialog('email-handoff'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(1, [window.byText('.dialog .field-label', /—/)])],
        patch: () => {
          const label = window.byText('.dialog .field-label', /—/)
          label.textContent = 'To'
          const note = window.like(label, 'span', 'From their trusted keys.')
          note.style.cssText = 'font-size:var(--font-xs);color:var(--text-meta)'
          label.closest('.field').append(note)
          window.dk(label)
          window.dk(note)
        }
      }
    ]
  },
  {
    id: 'storage-behaviour',
    stack: 'down',
    parts: [
      {
        setup: async (page, context) => {
          await openDialog('settings-storage')(page, context)
          await page.evaluate(() => {
            const heads = [...document.querySelectorAll('.settings-pane h4')]
            heads.find((head) => head.textContent.trim() === 'On launch').scrollIntoView()
          })
          await rest(page)
        },
        clip: (page) => boxOf(page, '.settings-pane', 0),
        marks: () => {
          const heads = window.seen('.settings-pane h4')
          const launch = heads.find((head) => head.textContent.trim() === 'On launch')
          const full = heads.find(
            (head) => head.textContent.trim() === 'When the tab strip is full'
          )
          const block = (head) => [
            head,
            head.nextElementSibling,
            head.nextElementSibling.nextElementSibling
          ]
          return [window.spot(1, block(launch)), window.spot(1, block(full))]
        },
        patch: () => {
          const heads = window.seen('.settings-pane h4')
          const moved = heads.filter((head) =>
            /^(On launch|When the tab strip is full)$/.test(head.textContent.trim())
          )
          for (const head of moved) {
            head.nextElementSibling.nextElementSibling.remove()
            head.nextElementSibling.remove()
            head.remove()
          }
        },
        changed: () => []
      },
      {
        setup: openDialog('settings-behaviour'),
        clip: PANE,
        marks: () => [],
        patch: () => {
          const pane = document.querySelector('.settings-behaviour')
          const [toggle] = window.seen('.settings-behaviour .setting-toggle')
          const [note] = window.seen('.settings-behaviour .setting-note')
          const head = document.querySelector('.settings-behaviour h4')
          const add = (title, label, words, isOn) => {
            const heading = head.cloneNode(true)
            heading.textContent = title
            heading.style.marginTop = 'var(--space-4)'
            const row = toggle.cloneNode(true)
            row.querySelector('span').textContent = label
            row.querySelector('input').checked = isOn
            const hint = note.cloneNode(true)
            hint.textContent = words
            pane.append(heading, row, hint)
            window.dk(heading)
            window.dk(row)
          }
          add(
            'On launch',
            'Reopen the comparisons that were open when I quit',
            'Turning it off forgets the ones already stored.',
            true
          )
          add(
            'When the tab strip is full',
            'Close the oldest comparison to make room',
            'An unsaved comparison always asks first.',
            false
          )
        }
      }
    ]
  },
  {
    id: 'spelling',
    stack: 'down',
    parts: [
      {
        setup: openDialog('settings-behaviour'),
        clip: PANE,
        marks: () => [
          window.spot(1, '.settings-behaviour h4'),
          window.spot(2, [window.byText('.setting-toggle span', /^Maximize/)])
        ],
        patch: () => {
          const row = window.byText('.setting-toggle span', /^Maximize/)
          row.textContent = row.textContent.replace('Maximize', 'Maximise')
          window.dk(row, 2)
        }
      },
      {
        setup: openDialog('settings-shortcuts'),
        clip: (page) => unionOf(page, '.settings-pane h4, .settings-pane .dialog-note'),
        marks: () => [window.spot(2, '.settings-pane .dialog-note')],
        patch: () => {
          const note = document.querySelector('.settings-pane .dialog-note')
          note.textContent = note.textContent.replace('minimized', 'minimised')
          window.dk(note, 2)
        }
      }
    ]
  },
  {
    id: 'cli-case',
    setup: openDialog('settings-cli'),
    clip: (page) => boxOf(page, '.cli-list'),
    marks: () => [window.spot(1, [window.byText('.cli-list dd', /^Resolve/)])],
    patch: () => {
      const row = window.byText('.cli-list dd', /^Resolve/)
      row.textContent = 'resolve a merge conflict git handed over'
      window.dk(row)
    }
  },
  {
    id: 'zoom-note',
    setup: async (page, context) => {
      await openDialog('settings-appearance')(page, context)
      await page.evaluate(() => document.querySelector('.font-preview').scrollIntoView())
      await rest(page)
    },
    clip: async (page) => {
      const box = await page.evaluate(() => {
        const note = [...document.querySelectorAll('.settings-pane .setting-note')].at(-1)
        const zoom = note.previousElementSibling
        const above = zoom.previousElementSibling
        const font = above.classList.contains('setting-note') ? above.previousElementSibling : above
        const top = font.getBoundingClientRect().top
        const edge = zoom.getBoundingClientRect()
        const bottom = note.getBoundingClientRect().bottom
        return { x: edge.x, y: top, width: edge.width, height: bottom - top }
      })
      return fitted(box, 14)
    },
    marks: () => [window.spot(1, [window.seen('.settings-pane .setting-note').at(-1)])],
    patch: () => {
      const note = window.seen('.settings-pane .setting-note').at(-1)
      const font = note.previousElementSibling.previousElementSibling
      const moved = note.cloneNode(true)
      moved.textContent = 'Only fonts installed on this computer are listed.'
      note.textContent = note.textContent.replace(
        ' Only fonts installed on this computer are listed.',
        ''
      )
      font.after(moved)
      window.dk(moved)
      window.dk(note)
    }
  },
  {
    id: 'xml-tree',
    parts: [
      {
        setup: fillTool('json', '{"name":"api","hosts":["a","b"]}'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(2, '.dialog .tool-head .seg')],
        patch: () => {}
      },
      {
        setup: async (page) => {
          await fillTool('json', '{"name":"api","hosts":["a","b"]}')(page)
          await keep(page, 'switch', '.dialog .tool-head .seg-field')
          await fillTool('xml', '<api version="1.5"><host>a</host><host>b</host></api>')(page)
        },
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(1, '.txm-block'), window.spot(1, '.txm-tree')],
        patch: () => {
          const choice = window.kept('switch')
          document.querySelector('.txm-bh > span').after(choice)
          choice.style.marginRight = 'auto'
          choice.style.marginLeft = 'var(--space-2)'
          document.querySelector('.txm-tree').style.display = 'none'
          window.dk(choice)
        }
      }
    ]
  },
  {
    id: 'jwt-room',
    setup: fillTool('jwt', JWT),
    clip: (page) => boxOf(page, '.dialog'),
    marks: () => [
      ...window.each(1, window.seen('.tj-block')),
      window.spot(2, '.tj-in'),
      window.spot(3, '.tt-desc'),
      window.spot(3, '.tj-note')
    ],
    patch: () => {
      const field = document.querySelector('.tj-in')
      field.style.cssText += ';flex:0 0 auto;height:58px;min-height:0'
      const [header, payload] = window.seen('.tj-block')
      const pair = window.like(header, 'div')
      pair.style.cssText = 'display:flex;gap:var(--space-2);flex:1;min-height:0'
      header.before(pair)
      pair.append(header, payload)
      header.style.flex = '1'
      payload.style.flex = '1.4'
      const words = document.querySelector('.tt-desc')
      words.textContent = 'Paste a JWT to read its header and claims.'
      window.dk(field, 2)
      window.dk(words, 3)
      for (const block of window.seen('.tj-block')) window.dk(block, 1)
    }
  },
  {
    id: 'accent-captions',
    stack: 'down',
    parts: [
      {
        setup: fillTool('base64', 'hello world'),
        clip: (page) => boxOf(page, '.dialog .tool-head', 10),
        marks: () => [window.spot(1, '.tool-count')],
        patch: () => {
          const count = document.querySelector('.tool-count')
          count.style.color = 'var(--text-meta)'
          window.dk(count)
        }
      },
      {
        setup: fillTool('url', 'https://example.com/a b?q=1&r=two words'),
        clip: (page) => boxOf(page, '.tur-params', 10),
        marks: () => [window.spot(1, '.tur-k')],
        patch: () => {
          const label = document.querySelector('.tur-k')
          label.style.color = 'var(--text-meta)'
          window.dk(label)
        }
      },
      {
        setup: fillTool('lines', 'delta\nalpha\ncharlie'),
        clip: (page) => boxOf(page, '.dialog .tool-head', 10),
        marks: () => [window.spot(2, '.tool-count')],
        patch: () => {}
      }
    ]
  },
  {
    id: 'untitled-tabs',
    setup: async (page) => {
      await showPanel(page, 'snippets')
      for (let count = 0; count < 3; count += 1) {
        await page.locator('[data-tour="snippet-new"]').click()
        await page.waitForTimeout(300)
      }
      await page.mouse.move(900, 500)
      await page.waitForTimeout(400)
    },
    clip: async () => ({ x: 312, y: 0, width: 640, height: 52 }),
    marks: () =>
      window.each(
        1,
        window.seen('.diff-tabs .name').filter((name) => name.textContent.trim() === 'Untitled')
      ),
    patch: () => {
      const names = window
        .seen('.diff-tabs .name')
        .filter((name) => name.textContent.trim() === 'Untitled')
      for (const [place, name] of names.entries()) {
        if (place === 0) continue
        name.textContent = `Untitled ${String(place + 1)}`
        window.dk(name)
      }
    },
    teardown: async (page) => {
      await inStores(page, `st('diff').closeAllTabs?.()`).catch(() => {})
    }
  },
  {
    id: 'status-links',
    setup: async (page) => {
      await showPanel(page, 'snippets')
      const search = page.locator('.usb-top input[type="search"]')
      await search.fill('Release notes 3.5')
      await page.waitForTimeout(400)
      await page.locator('.snippets-section .row', { hasText: 'Release notes 3.5' }).first().click()
      await search.fill('')
      await page.mouse.move(900, 500)
      await page.waitForTimeout(500)
    },
    clip: async () => ({ x: 780, y: 744, width: 500, height: 56 }),
    marks: () => [window.spot(1, '.es-view'), window.spot(2, '.es-lang')],
    patch: () => {
      const view = document.querySelector('.es-view')
      const rail = document.querySelector('.sidebar-nav .seg')
      const group = rail.cloneNode(false)
      group.className = 'seg'
      for (const [word, isOn] of [
        ['Rendered', true],
        ['Plain', false]
      ]) {
        const choice = rail.querySelector('.seg-opt:not(.on)').cloneNode(false)
        choice.removeAttribute('data-tip')
        choice.textContent = word
        choice.classList.toggle('on', isOn)
        choice.style.cssText =
          'height:var(--chip-h);font-size:var(--font-xs);padding:0 var(--space-2)'
        group.append(choice)
      }
      group.style.cssText = 'margin-right:var(--space-3)'
      view.replaceWith(group)
      const syntax = document.querySelector('.es-lang')
      syntax.style.cssText +=
        ';text-decoration:none;border:1px solid var(--btn-edge);border-radius:var(--radius);padding:0 var(--space-2);height:var(--chip-h)'
      window.dk(group, 1)
      window.dk(syntax, 2)
    }
  },
  {
    id: 'swatch-mark',
    setup: async (page) => {
      await showPanel(page, 'snippets')
      const row = page.locator('.snippets-section .row', { hasText: 'Invoice total' }).first()
      await row.click({ button: 'right' })
      await page.locator('.rcm .rcm-sw[data-color="blue"]').click()
      await page.waitForTimeout(300)
      await row.click({ button: 'right' })
      await page.waitForTimeout(300)
      await page.mouse.move(900, 640)
    },
    clip: (page) => boxOf(page, '.rcm'),
    marks: () => [window.spot(1, '.rcm-sw[aria-checked="true"]'), window.spot(2, '.rcm-none')],
    patch: () => {
      const picked = document.querySelector('.rcm-sw[aria-checked="true"]')
      picked.querySelector('svg').style.display = 'none'
      picked.querySelector('.rcm-dot').style.boxShadow =
        '0 0 0 2px var(--bg-elevated), 0 0 0 3.5px var(--text)'
      const none = document.querySelector('.rcm-none .rcm-dot')
      none.style.borderColor = 'var(--text-meta)'
      const slash = document.createElement('style')
      slash.textContent = '.rcm-none .rcm-dot::after{background:var(--text-meta) !important}'
      document.head.append(slash)
      window.dk(picked, 1)
      window.dk(document.querySelector('.rcm-none'), 2)
    },
    teardown: async (page) => {
      await page.keyboard.press('Escape')
    }
  },
  {
    id: 'rail-tip',
    setup: async (page) => {
      await showPanel(page, 'home')
    },
    hold: summon('.sidebar-nav .seg-opt.on'),
    clip: async () => ({ x: 0, y: 0, width: 312, height: 76 }),
    marks: () => [window.spot(1, '.tip-bubble'), window.spot(2, '.sidebar-nav .seg-opt.on')],
    patch: () => {
      document.querySelector('.tip-bubble').style.display = 'none'
      window.dk(document.querySelector('.sidebar-nav .seg-opt.on'))
    }
  },
  {
    id: 'pairing-label',
    parts: [
      {
        setup: openDialog('lan-add-code'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [window.spot(1, '.code-label')],
        patch: () => {
          const label = document.querySelector('.code-label')
          label.style.cssText += ';font-size:var(--font-md);font-weight:400;color:var(--text-dim)'
          window.dk(label)
        }
      },
      {
        setup: openDialog('save-diff'),
        clip: (page) => boxOf(page, '.dialog'),
        marks: () => [
          window.spot(2, [window.seen('.dialog .field-label, .dialog label > span')[0]])
        ],
        patch: () => {}
      }
    ]
  }
]

FINDINGS.push({
  id: 'history-age',
  setup: async (page) => {
    await openSnippet('Backfill script')(page)
    await page.locator('.snippet-doc:visible .editor-area').click({ position: { x: 90, y: 14 } })
    await page.waitForTimeout(400)
    await page.keyboard.type('# edited\n')
    await page
      .locator('#toolbar-doc-actions')
      .getByRole('button', { name: 'Save', exact: true })
      .click()
    await page.waitForTimeout(600)
    await page
      .locator('#toolbar-doc-actions')
      .getByRole('button', { name: 'More snippet actions' })
      .click()
    await page.getByRole('menuitem', { name: 'History' }).click()
    await page.waitForTimeout(600)
    await page.mouse.move(900, 1200)
  },
  clip: async () => ({ x: 840, y: 100, width: 440, height: 190 }),
  marks: () =>
    window.each(
      1,
      window
        .seen('.snippet-doc *')
        .filter(
          (leaf) => leaf.childElementCount === 0 && /^\d+[smhd]$/.test(leaf.textContent.trim())
        )
    ),
  patch: () => {
    const ages = window
      .seen('.snippet-doc *')
      .filter((leaf) => leaf.childElementCount === 0 && /^\d+[smhd]$/.test(leaf.textContent.trim()))
    for (const age of ages) {
      age.textContent = `${age.textContent.trim()} ago`
      window.dk(age)
    }
  }
})

const BARE = [
  {
    id: 'trusted-empty',
    setup: openDialog('trusted-keys'),
    clip: (page) => boxOf(page, '.dialog'),
    marks: () => [window.spot(1, '.dialog .trusted-list')],
    patch: () => {
      document.querySelector('.dialog .trusted-list').style.display = 'none'
      window.dk(document.querySelector('.dialog .empty'))
    }
  }
]

baseTest('sixth audit proposals: no trusted keys', async ({ app, page }) => {
  baseTest.skip(ONLY !== undefined && !ONLY.includes('trusted-empty'))
  baseTest.setTimeout(600_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  const ids = await seedLibrary(page)
  await zoomed(app, page)
  for (const finding of BARE) {
    try {
      await render(page, finding, { ids, app })
      console.log(`DONE ${finding.id}`)
    } catch (error) {
      console.log(`FAILED ${finding.id}: ${String(error).split('\n').slice(0, 3).join(' | ')}`)
    }
  }
})

test('sixth audit proposals: before and after', async ({ app, page }) => {
  test.skip(ONLY !== undefined && !FINDINGS.some((finding) => ONLY.includes(finding.id)))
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
      console.log(`DONE ${finding.id}`)
    } catch (error) {
      console.log(`FAILED ${finding.id}: ${String(error).split('\n').slice(0, 3).join(' | ')}`)
      await settle(page).catch(() => {})
    }
  }
})
