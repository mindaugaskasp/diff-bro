import { test as baseTest, freshProfileDir, showPanel, openSide } from '../../tests/e2e/Support/fixtures.ts'
import {
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary,
  seedTrustedKeys
} from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 2026-12-17 second design audit: each finding as it stands, then patched on the live DOM.
const OUT = 'design/render/out/audit-1217b/ba'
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
  profileDir: async ({}, use) => {
    const dir = freshProfileDir()
    seedTrustedKeys(dir)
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

const openDialog = (id) => async (page, ids) => {
  await closeEveryDialog(page)
  await dialogOpeners(ids)
    .find((opener) => opener.id === id)
    .open(page)
  await page.waitForTimeout(300)
}

const filePair = (ext, left, right) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
  const paths = [join(dir, `before.${ext}`), join(dir, `after.${ext}`)]
  writeFileSync(paths[0], left)
  writeFileSync(paths[1], right)
  return paths
}

const service = (edit) =>
  JSON.stringify(
    {
      name: 'api',
      version: edit ? '1.5.0' : '1.4.0',
      replicas: edit ? 5 : 3,
      image: 'registry.local/api',
      port: 8080,
      hosts: edit ? ['a', 'b', 'c'] : ['a', 'b'],
      resources: { cpu: '500m', memory: edit ? '1Gi' : '512Mi' },
      probes: { live: '/healthz', ready: '/ready', period: 10 },
      flags: { cache: true, trace: false, beta: edit },
      region: 'eu',
      owner: 'platform'
    },
    null,
    2
  )

const PANE = { x: 250, y: 100, width: 940 }

const FINDINGS = [
  {
    id: 'change-nav',
    setup: async (page, _ids, app) => {
      await page.locator('.diff-tabs .add').click()
      const [left, right] = filePair('json', service(false), service(true))
      await openSide(app, page, 'left', left)
      await openSide(app, page, 'right', right)
      await page.waitForTimeout(900)
      await page.mouse.move(1270, 500)
    },
    clip: async () => ({ x: 312, y: 420, width: 968, height: 380 }),
    patch: () => {
      const bars = [...document.querySelectorAll('footer, div')].filter((el) => {
        const box = el.getBoundingClientRect()
        return box.top > 740 && box.width > 800 && /^\s*Lines/.test(el.textContent)
      })
      const bar = bars.at(-1)
      const square = document.querySelector('.toolbar .btn-square')
      const arrow = (points, tip) => {
        const button = square.cloneNode(true)
        button.querySelector('svg').innerHTML = `<polyline points="${points}"></polyline>`
        button.setAttribute('data-tip', tip)
        button.style.cssText = 'height: 20px; width: 24px; min-width: 0; padding: 0;'
        return button
      }
      const group = document.createElement('span')
      group.style.cssText =
        'margin-left: auto; display: inline-flex; align-items: center; gap: 4px; color: var(--text-meta); font-size: var(--font-xs);'
      const count = document.createElement('span')
      count.textContent = 'Change 2 of 6'
      count.style.cssText = 'padding: 0 6px; font-variant-numeric: tabular-nums;'
      group.append(arrow('18 15 12 9 6 15', 'Previous change (Shift+F7)'), count, arrow('6 9 12 15 18 9', 'Next change (F7)'))
      bar.style.display = 'flex'
      bar.style.alignItems = 'center'
      bar.append(group)
    }
  },
  {
    id: 'row-menu',
    setup: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('.snippets-section .row').nth(1).click({ button: 'right' })
      await page.waitForTimeout(200)
    },
    clip: async () => ({ x: 0, y: 170, width: 430, height: 410 }),
    patch: () => {
      const menu = document.querySelector('.rcm')
      const secret = menu.querySelector('.ctx-item')
      const separator = menu.querySelector('.ctx-sep')
      const item = (label, icon) => {
        const button = secret.cloneNode(true)
        button.querySelector('.ctx-label').textContent = label
        button.querySelector('svg').innerHTML = icon
        button.removeAttribute('data-tip')
        return button
      }
      const remove = item(
        'Delete…',
        '<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14H6L5 6"></path><path d="M10 11v6M14 11v6M9 6V4h6v2"></path>'
      )
      remove.style.color = 'var(--danger, var(--removed-text, #e5534b))'
      menu.prepend(
        item('Copy', '<rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>'),
        item('Compare with…', '<path d="M8 3v18M16 3v18"></path><path d="M3 8h5M16 16h5"></path>'),
        item('Share…', '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line>'),
        item('Export as File…', '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>'),
        item('Favorite', '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>'),
        separator.cloneNode()
      )
      menu.append(separator.cloneNode(), remove)
    },
    teardown: async (page) => {
      await page.keyboard.press('Escape')
    }
  },
  {
    id: 'tag-list',
    setup: async (page) => {
      await showPanel(page, 'snippets')
      await page.locator('.usb-top input[type="search"]').fill('#')
      await page.mouse.move(1270, 790)
      await page.waitForTimeout(200)
    },
    clip: async () => ({ x: 0, y: 60, width: 312, height: 270 }),
    patch: () => {
      const hues = new Map()
      for (const dot of document.querySelectorAll('.tw-dot, .ts-head [class*="dot"]')) {
        const hue = getComputedStyle(dot).backgroundColor
        for (const word of dot.parentElement.textContent.trim().split(/\s*\/\s*/)) hues.set(word, hue)
      }
      const palette = ['#f48fb1', '#f5a623', '#5ad68a', '#4dd0c8', '#5ab8ff', '#c4a0ff']
      const hueOf = (name, place) => hues.get(name) || palette[place % palette.length]
      ;[...document.querySelectorAll('.scope-list li')].forEach((option, place) => {
        const dot = document.createElement('span')
        dot.style.cssText = `width: 7px; height: 7px; border-radius: 50%; flex: none; background: ${hueOf(option.textContent.trim(), place)};`
        const count = document.createElement('span')
        count.textContent = String((place % 3) + 1)
        count.style.cssText = 'margin-left: auto; color: var(--text-meta); font-size: var(--font-xs); font-variant-numeric: tabular-nums;'
        option.style.cssText = 'display: flex; align-items: center; gap: 8px;'
        option.prepend(dot)
        option.append(count)
      })
    },
    teardown: async (page) => {
      await page.locator('.usb-top input[type="search"]').fill('')
    }
  },
  {
    id: 'passphrase',
    setup: async (page, ids) => {
      await openDialog('snippet-export')(page, ids)
      await page.locator('[role="dialog"] input[type="password"]').fill('correct horse battery')
    },
    clip: (page) => boxOf(page, '[role="dialog"]', 40),
    patch: () => {
      const label = document.querySelector('[role="dialog"] label')
      const input = label.querySelector('input')
      const wrap = document.createElement('span')
      wrap.style.cssText = 'position: relative; display: block; width: 100%;'
      input.style.width = '100%'
      input.style.boxSizing = 'border-box'
      input.replaceWith(wrap)
      wrap.append(input)
      input.style.paddingRight = '34px'
      const eye = document.createElement('button')
      eye.type = 'button'
      eye.setAttribute('aria-label', 'Show passphrase')
      eye.innerHTML =
        '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>'
      eye.style.cssText =
        'position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 6px; background: none; color: var(--text-meta); cursor: pointer;'
      wrap.append(eye)
      const again = label.cloneNode(true)
      again.firstChild.textContent = 'Repeat passphrase '
      again.querySelector('input').value = 'correct horse battery'
      again.querySelector('button').remove()
      again.querySelector('input').style.paddingRight = ''
      label.after(again)
      document.querySelector('[role="dialog"] .dialog-note').textContent =
        'You’ll need this passphrase to import the file.'
    }
  },
  {
    id: 'logs',
    setup: openDialog('settings-logs'),
    clip: async () => ({ ...PANE, height: 150 }),
    patch: () => {
      const pane = document.querySelector('.settings-pane')
      pane.querySelector('.dialog-note').textContent = 'Unexpected errors are written to this folder.'
      const actions = pane.querySelector('.dialog-actions')
      const [reveal, clear, standard, change] = actions.querySelectorAll('button')
      change.classList.remove('btn-primary')
      actions.append(change, reveal, standard, clear)
      actions.style.cssText =
        'display: flex; justify-content: flex-start; gap: var(--space-2, 8px); margin: var(--space-2, 8px) 0 0; padding: 0; position: static; background: none;'
    }
  },
  {
    id: 'terminal',
    setup: openDialog('settings-cli'),
    clip: async () => ({ ...PANE, height: 470 }),
    patch: () => {
      const section = document.querySelector('.settings-pane section')
      const path = section.querySelector('.path')
      const actions = section.querySelector('.dialog-actions')
      const install = actions.querySelector('button')
      install.classList.remove('btn-primary')
      const line = document.createElement('div')
      line.style.cssText = 'display: flex; align-items: center; gap: var(--space-2, 8px);'
      path.before(line)
      path.style.cssText = 'flex: 1 1 auto; min-width: 0; margin: 0;'
      line.append(path, install)
      actions.remove()
      section.querySelector('.dialog-note').innerHTML =
        'Adds a <code>diffbro</code> command to your terminal.'
    }
  },
  {
    id: 'languages',
    setup: openDialog('settings-languages'),
    clip: async () => ({ ...PANE, height: 300 }),
    patch: () => {
      for (const row of document.querySelectorAll('.lang-row.is-off')) {
        for (const part of row.querySelectorAll('.lang-field, .lang-browse, .lang-limit')) part.remove()
        row.style.cssText = 'display: flex; align-items: center; min-height: 40px;'
      }
    }
  },
  {
    id: 'limits',
    setup: openDialog('settings-limits'),
    clip: async () => ({ x: 76, y: 60, width: 660, height: 480 }),
    patch: () => {
      const names = ['Text or code file', 'Spreadsheet', 'Snippet', 'Diff image height']
      const units = ['MB', 'MB', 'KB', 'px']
      const rows = [...document.querySelectorAll('.settings-pane .limits .row')]
      rows.forEach((row, place) => {
        row.querySelector('span').textContent = names[place]
        const input = row.querySelector('input')
        const holder = document.createElement('span')
        holder.style.cssText = 'display: inline-flex; align-items: center; gap: 8px; justify-self: end;'
        const unit = document.createElement('span')
        unit.textContent = units[place]
        unit.style.cssText = 'color: var(--text-meta); font-size: var(--font-sm); width: 22px;'
        input.replaceWith(holder)
        holder.append(input, unit)
      })
      document.querySelector('.settings-pane .limits h4').textContent = 'Largest size'
      for (const label of document.querySelectorAll('.settings-nav .nav-label')) {
        if (label.textContent.trim() === 'Shortcuts') label.textContent = 'Quick look-up'
      }
    }
  },
  {
    id: 'shortcuts',
    setup: openDialog('keyboard-shortcuts'),
    clip: (page) => boxOf(page, '[role="dialog"]', 24),
    patch: () => {
      const dialog = document.querySelector('[role="dialog"]')
      const note = dialog.querySelector('.dialog-note')
      const search = document.querySelector('.usb-top .field-search').cloneNode(true)
      search.querySelector('input').placeholder = 'Filter shortcuts'
      search.querySelector('button')?.remove()
      note.replaceWith(search)
      dialog.style.width = 'var(--dialog-large)'
      const groups = dialog.querySelector('.groups')
      groups.style.cssText = 'display: block; columns: 2; column-gap: 40px; max-height: none; overflow: visible;'
      search.style.cssText = 'display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 10px; margin-bottom: 14px; box-sizing: border-box;'
      for (const group of groups.querySelectorAll('.group')) group.style.cssText = 'break-inside: avoid; margin: 0 0 16px;'
      search.style.cssText =
        'display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 0 10px; margin-bottom: 16px; box-sizing: border-box; border: 1px solid var(--field-edge, var(--border)); border-radius: 8px; background: var(--field-face, var(--bg));'
      search.querySelector('input').style.cssText = 'flex: 1 1 auto; height: 28px; border: 0; outline: 0; background: none; box-shadow: none;'
    }
  },
  {
    id: 'share',
    setup: openDialog('share-diff'),
    clip: (page) => boxOf(page, '[role="dialog"]', 24),
    patch: () => {
      const dialog = document.querySelector('[role="dialog"]')
      dialog.querySelector('.field-label').textContent = 'Share with'
      dialog.querySelector('.picked').style.display = 'none'
      dialog.querySelector('.listfoot span').textContent = '5 people'
      dialog.querySelector('.filterbar .btn').textContent = 'Has email'
      dialog.querySelector('.filterbar input').placeholder = 'Search people…'
      dialog.querySelector('.listfoot .btn').textContent = 'Add person…'
      for (const none of dialog.querySelectorAll('.rc-mail.none')) none.textContent = 'No email'
    }
  },
  {
    id: 'tabs',
    setup: async (page, _ids, app) => {
      for (const ext of ['json', 'yaml', 'csv']) {
        await page.locator('.diff-tabs .add').click()
        const [left, right] = filePair(ext, 'a: 1\n', 'a: 2\n')
        await openSide(app, page, 'left', left)
        await openSide(app, page, 'right', right)
        await page.waitForTimeout(500)
      }
      await page.mouse.move(1270, 790)
    },
    clip: async () => ({ x: 312, y: 28, width: 968, height: 34 }),
    patch: () => {
      const strip = document.querySelector('.diff-tabs')
      for (const button of strip.querySelectorAll(':scope > button:not(.add)')) button.style.display = 'none'
      const track = strip.querySelector('.track')
      track.style.cssText = 'display: flex; overflow: hidden; flex: 0 1 auto; min-width: 0; scroll-behavior: auto;'
      track.scrollLeft = 0
      for (const tab of track.querySelectorAll('.tab')) {
        tab.style.cssText = `flex: 0 ${tab.classList.contains('active') ? 0 : 1} auto; width: auto; min-width: 72px; max-width: 220px;`
        tab.querySelector('.tab-label').style.cssText = 'flex: 1 1 auto; min-width: 0; max-width: none; width: auto;'
        tab.querySelector('.tab-open').style.cssText = 'flex: 0 1 auto; max-width: none; width: auto; min-width: 0;'
        const name = tab.querySelector('.name')
        name.style.cssText = 'max-width: none; width: auto;'
        name.textContent = name.textContent.replace(/^before\.(\w+) ↔ after\.\w+$/, 'before ↔ after.$1')
      }
    }
  }
]

async function capture(page, finding, state) {
  const themes = state === 'before' ? SHOWN : [...SHOWN, ...OTHERS]
  for (const theme of themes) {
    await setTheme(page, theme)
    const isShown = SHOWN.includes(theme)
    await page.screenshot({
      path: `${OUT}/${finding.id}-${state}-${theme}.${isShown ? 'png' : 'jpg'}`,
      clip: scaled(await finding.clip(page)),
      ...(isShown ? {} : { type: 'jpeg', quality: 72 })
    })
  }
}

async function render(page, finding, ids, app) {
  await closeEveryDialog(page)
  await finding.setup(page, ids, app)
  await capture(page, finding, 'before')
  await page.evaluate(finding.patch)
  await page.waitForTimeout(150)
  await capture(page, finding, 'after')
  await finding.teardown?.(page)
  await closeEveryDialog(page)
  await page.reload()
  await page.locator('.sidebar-nav').waitFor()
  await page.waitForTimeout(600)
}

test('second audit proposals: before and after', async ({ app, page }) => {
  test.setTimeout(1_500_000)
  mkdirSync(OUT, { recursive: true })
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(2)
  })
  await page.setViewportSize({ width: 2560, height: 1600 })
  await seedDemoLibrary(page)
  const ids = await seedLibrary(page)
  for (const finding of FINDINGS) {
    if (ONLY && !ONLY.includes(finding.id)) continue
    try {
      await render(page, finding, ids, app)
    } catch (error) {
      console.log(`FAILED ${finding.id}: ${String(error).split('\n').slice(0, 3).join(' | ')}`)
      await page.reload()
      await page.locator('.sidebar-nav').waitFor()
    }
  }
})
