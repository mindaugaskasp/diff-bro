import { test as baseTest, freshProfileDir, showPanel, openSide, openViewMenu, closeViewMenu } from '../../tests/e2e/Support/fixtures.ts'
import { closeEveryDialog, dialogOpeners, inStores, seedLibrary, seedTrustedKeys } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 2026-12-17 third design audit: each finding as it stands, then patched on the live DOM.
const OUT = 'design/render/out/audit-1217c/ba'
const ONLY = process.env.ONLY?.split(',')
const SHOWN = ['dark', 'light']
const OTHERS = ['solar', 'neon', 'contrast', 'nord', 'sepia', 'dim', 'beacon', 'meridian', 'linen', 'bloom', 'nyan', 'matrix', 'volcano', 'amber', 'tide', 'ember', 'graphite', 'vector']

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

const openDialog = (id) => async (page, ids) => {
  await closeEveryDialog(page)
  await dialogOpeners(ids).find((opener) => opener.id === id).open(page)
  await page.waitForTimeout(300)
}

const jsonPair = () => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-audit-'))
  const paths = [join(dir, 'before.json'), join(dir, 'after.json')]
  writeFileSync(paths[0], JSON.stringify({ name: 'api', port: 8080, hosts: ['a', 'b'], flags: { cache: true, trace: false } }, null, 2))
  writeFileSync(paths[1], JSON.stringify({ name: 'api', port: 8443, hosts: ['a', 'b', 'c'], flags: { cache: true }, region: 'eu' }, null, 2))
  return paths
}

const openJsonPair = async (page, app) => {
  await page.locator('.diff-tabs').getByRole('button', { name: 'New comparison', exact: true }).click()
  const [left, right] = jsonPair()
  await openSide(app, page, 'left', left)
  await openSide(app, page, 'right', right)
  await page.waitForTimeout(900)
}

const openSnippets = async (page, names) => {
  await showPanel(page, 'snippets')
  for (const name of names) await page.locator('.snippets-section .row', { hasText: name }).first().click()
  await page.waitForTimeout(400)
}

const FINDINGS = [
  {
    id: 'share-email',
    setup: openDialog('share-diff'),
    clip: (page) => boxOf(page, '.dialog'),
    patch: () => {
      for (const mail of document.querySelectorAll('.rc-mail')) {
        mail.style.flex = '0 1 auto'
        mail.style.minWidth = '0'
        mail.style.overflow = 'hidden'
        mail.style.textOverflow = 'ellipsis'
        mail.style.whiteSpace = 'nowrap'
        mail.style.maxWidth = '40%'
      }
      for (const none of document.querySelectorAll('.rc-mail.none')) {
        none.style.flex = 'none'
        none.style.overflow = 'visible'
        none.style.maxWidth = 'none'
        none.style.paddingRight = '2px'
      }
      for (const name of document.querySelectorAll('.rc-name')) {
        name.style.flex = '1 1 0'
        name.style.minWidth = '0'
      }
    }
  },
  {
    id: 'structure-labels',
    setup: async (page, _ids, app) => {
      await openJsonPair(page, app)
      const menu = await openViewMenu(page)
      await menu.getByText(/structure/i).first().click()
      await closeViewMenu(page).catch(() => {})
      await page.mouse.move(700, 600)
      await page.waitForTimeout(400)
    },
    clip: async () => ({ x: 800, y: 29, width: 480, height: 190 }),
    patch: () => {
      const strip = document.querySelector('.structure-diff .pane-labels')
      strip.style.top = '12px'
    }
  },
  {
    id: 'home-search',
    setup: async (page) => {
      await showPanel(page, 'home')
      await page.evaluate(() => {
        window.__home = document.querySelector('.home').innerHTML
      })
      await page.locator('.usb-top input[type="search"]').fill('json')
      await page.mouse.move(900, 600)
      await page.waitForTimeout(300)
    },
    clip: async () => ({ x: 0, y: 29, width: 312, height: 420 }),
    patch: () => {
      const home = document.querySelector('.home')
      home.innerHTML = window.__home
      home.querySelector('.home-grid')?.closest('.home-block').remove()
      for (const row of home.querySelectorAll('.home-item'))
        if (!row.textContent.toLowerCase().includes('json')) row.remove()
    },
    teardown: async (page) => {
      await page.locator('.usb-top input[type="search"]').fill('')
    }
  },
  {
    id: 'tabs-squeezed',
    setup: async (page, _ids, app) => {
      await openSnippets(page, ['Service architecture', 'Feature flags', 'Release notes 3.5', 'Backfill script'])
      await openJsonPair(page, app)
      await page.mouse.move(700, 600)
    },
    clip: async () => ({ x: 312, y: 29, width: 968, height: 31 }),
    patch: () => {
      for (const icon of document.querySelectorAll('.diff-tabs .tab[data-active="false"] .tab-open > svg'))
        icon.style.display = 'none'
      for (const tab of document.querySelectorAll('.diff-tabs .tab[data-active="false"]')) {
        tab.style.minWidth = '104px'
        tab.style.flexShrink = '1'
      }
      for (const name of document.querySelectorAll('.diff-tabs .tab[data-active="false"] .name')) {
        name.style.overflow = 'hidden'
        name.style.textOverflow = 'ellipsis'
        name.style.minWidth = '0'
      }
      document.querySelector('.diff-tabs .tab[data-active="true"]').scrollIntoView({ inline: 'end' })
    }
  },
  {
    id: 'json-tool',
    setup: async (page) => {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').textTool = a`, 'json')
      await page.waitForTimeout(300)
      await page.locator('.dialog textarea').first().fill('{"name":"api","version":"1.5.0","hosts":["a","b","c"],"flags":{"cache":true,"beta":false},"region":"eu"}')
      await page.locator('.dialog h3').click()
      await page.waitForTimeout(400)
    },
    clip: (page) => boxOf(page, '.dialog'),
    patch: () => {
      document.querySelector('.tjs-tree').style.display = 'none'
      const head = document.querySelector('.tjs-bh')
      const seg = document.querySelector('.tjs-ctrls .seg').cloneNode(true)
      const [text, tree] = seg.querySelectorAll('button')
      seg.querySelectorAll('button')[2].remove()
      text.textContent = 'Text'
      tree.textContent = 'Tree'
      seg.style.marginLeft = '10px'
      seg.style.marginRight = 'auto'
      head.querySelector('span').after(seg)
      head.style.display = 'flex'
      head.style.alignItems = 'center'
    }
  },
  {
    id: 'settings-save',
    setup: openDialog('settings-behaviour'),
    clip: (page) => boxOf(page, '.dialog', 10),
    patch: () => {
      const row = document.querySelector('.dialog-actions')
      row.querySelector('.btn-primary').remove()
      const done = row.querySelector('.btn-ghost')
      done.className = 'btn'
      done.textContent = 'Done'
    }
  },
  {
    id: 'appearance',
    setup: openDialog('settings-appearance'),
    clip: (page) => boxOf(page, '.dialog', 10),
    patch: () => {
      const pane = document.querySelector('.settings-appearance')
      const grids = [...pane.querySelectorAll('.theme-grid')]
      const labels = [...pane.querySelectorAll('.group-label')]
      grids[1].prepend(...grids[0].children)
      grids[0].remove()
      for (const grid of grids.slice(1)) {
        grid.style.gridTemplateColumns = 'repeat(9, minmax(0, 1fr))'
        grid.style.gap = '6px'
      }
      labels[0].textContent = 'System and light'
      for (const specimen of pane.querySelectorAll('.specimen')) {
        specimen.style.cssText += ';height:22px;min-height:0;padding:0 7px;display:flex;flex-direction:row;align-items:center;gap:4px;'
        const rows = specimen.querySelectorAll(':scope > .sp-row')
        specimen.querySelector(':scope > .sp-bar').style.display = 'none'
        rows[1].querySelector('.sp-bar').style.display = 'none'
        rows[0].style.cssText = 'display:flex;gap:4px;margin:0;flex:1 1 auto;width:auto;min-width:0;justify-content:flex-start;'
        rows[1].style.cssText = 'display:flex;margin:0;flex:none;width:auto;'
        for (const bar of rows[0].querySelectorAll('.sp-bar')) bar.style.maxWidth = '22px'
      }
      for (const name of pane.querySelectorAll('.tile-name')) {
        name.style.padding = '3px 8px'
        name.style.fontSize = 'var(--font-sm)'
      }
      const toggle = pane.querySelector('.setting-toggle')
      toggle.querySelector('span').textContent = 'Use a random theme each day'
      toggle.nextElementSibling.textContent = 'Changes at midnight.'
      pane.querySelector('.zoom-row > span').style.fontSize = 'var(--font-md)'
    }
  },
  {
    id: 'home-pins',
    setup: async (page) => {
      await showPanel(page, 'home')
      await page.mouse.move(900, 600)
    },
    clip: async () => ({ x: 0, y: 29, width: 312, height: 590 }),
    patch: () => {
      const [pins, recent] = document.querySelectorAll('.home > .home-block')
      const rows = [...recent.querySelectorAll('.home-item')]
      const list = document.createElement('div')
      for (const tile of pins.querySelectorAll('.tile')) {
        const row = rows.find((each) => each.querySelector('.row-2-name').textContent === tile.dataset.tip)
        if (row) list.append(row)
      }
      pins.querySelector('.home-grid').replaceWith(list)
    }
  },
  {
    id: 'network',
    setup: openDialog('settings-network'),
    clip: async () => ({ x: 76, y: 54, width: 1130, height: 330 }),
    patch: () => {
      const pane = document.querySelector('.network-settings')
      for (const off of pane.querySelectorAll('.setting-toggle.disabled')) {
        off.nextElementSibling.remove()
        off.remove()
      }
      pane.querySelector('.name-row').remove()
    }
  },
  {
    id: 'email',
    setup: openDialog('settings-email'),
    clip: async () => ({ x: 76, y: 54, width: 1130, height: 420 }),
    patch: () => {
      const pane = document.querySelector('.email-settings')
      pane.querySelector('h4').textContent = 'Email'
      const hint = pane.querySelector('.hint')
      const note = document.createElement('p')
      note.className = 'setting-note'
      note.style.margin = '4px 0 10px'
      note.append(...hint.querySelector('span > span').childNodes)
      note.lastChild.textContent = ' are filled in from the diff.'
      pane.querySelector('.field').after(note)
      hint.remove()
    }
  },
  {
    id: 'snippet-menu',
    setup: async (page) => {
      await openSnippets(page, ['Backfill script'])
      await page.locator('#toolbar-doc-actions').getByRole('button', { name: 'More snippet actions' }).click()
      await page.waitForTimeout(300)
    },
    clip: async () => ({ x: 860, y: 29, width: 420, height: 136 }),
    patch: () => {
      const labels = [...document.querySelectorAll('.ctx .ctx-label')]
      labels.find((each) => each.textContent === 'Copy as file').textContent = 'Copy as File'
      labels.find((each) => each.textContent === 'Export as file…').textContent = 'Export as File…'
      document.querySelector('#toolbar-doc-actions [aria-label="History"]').style.display = 'none'
    },
    teardown: async (page) => {
      await page.keyboard.press('Escape')
    }
  }
]

const FRESH = [
  {
    id: 'row-tags',
    setup: async (page) => {
      await page.waitForTimeout(1200)
      await page.mouse.move(900, 700)
    },
    clip: async () => ({ x: 0, y: 100, width: 312, height: 200 }),
    patch: () => {
      for (const row of document.querySelectorAll('.home-row')) {
        const text = row.querySelector('.row-2-text')
        const line = document.createElement('span')
        line.style.cssText = 'display: flex; align-items: baseline; gap: 8px; min-width: 0;'
        const name = row.querySelector('.row-2-name')
        name.style.flex = '1 1 auto'
        name.style.minWidth = '0'
        const age = row.querySelector('.home-age')
        age.style.flex = 'none'
        text.prepend(line)
        line.append(name, age)
      }
      const notes = []
      for (const meta of document.querySelectorAll('.row-meta')) {
        const edge = meta.getBoundingClientRect().right
        const cut = [...meta.querySelectorAll('.tag-word')].filter((tag) => tag.getBoundingClientRect().right > edge + 0.5)
        if (cut.length === 0) continue
        for (const tag of cut) tag.remove()
        const more = document.createElement('span')
        more.style.cssText = 'color: var(--text-meta); margin-left: 4px; flex: none;'
        more.textContent = `+${cut.length}`
        meta.append(more)
        notes.push(`${Math.round(more.getBoundingClientRect().right)} of ${Math.round(edge)}`)
      }
      window.__fit = notes.join(', ')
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
  const fit = await page.evaluate(() => window.__fit)
  if (fit) console.log(`FIT ${finding.id}: ${fit}`)
  await capture(page, finding, 'after')
  await finding.teardown?.(page)
  await closeEveryDialog(page)
  await page.reload()
  await page.locator('.sidebar-nav').waitFor()
  await page.waitForTimeout(600)
}

async function renderAll(page, app, findings, ids) {
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(2)
  })
  await page.setViewportSize({ width: 2560, height: 1600 })
  for (const finding of findings) {
    if (ONLY && !ONLY.includes(finding.id)) continue
    try {
      await render(page, finding, ids, app)
    } catch (error) {
      console.log(`FAILED ${finding.id}: ${String(error).split('\n').slice(0, 3).join(' | ')}`)
      await page.reload()
      await page.locator('.sidebar-nav').waitFor()
    }
  }
}

test('third audit proposals: before and after', async ({ app, page }) => {
  test.setTimeout(1_500_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  const ids = await seedLibrary(page)
  await renderAll(page, app, FINDINGS, ids)
})

test.describe('fresh install', () => {
  test.use({ isFreshInstall: true })
  test('third audit proposals: fresh profile', async ({ app, page }) => {
    test.setTimeout(600_000)
    mkdirSync(OUT, { recursive: true })
    await renderAll(page, app, FRESH, {})
  })
})
