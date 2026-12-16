import {
  test as baseTest,
  freshProfileDir,
  showPanel,
  openViewMenu
} from '../../tests/e2e/Support/fixtures.ts'
import {
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary,
  seedTrustedKeys
} from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync, rmSync } from 'node:fs'

// 2026-12-17 design audit: each finding as it stands, then patched on the live DOM.
const OUT = 'design/render/out/audit-1217/ba'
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
const SHOWN = ['dark', 'light']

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
  await page.waitForTimeout(420)
}

const boxOf = async (page, selector, pad = 12) => {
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

const FINDINGS = [
  {
    id: 'toolbar',
    setup: async () => {},
    clip: async () => ({ x: 760, y: 28, width: 520, height: 64 }),
    patch: () => {
      const options = document.querySelector('.toolbar .options')
      const viewGroup = options.querySelector('.group')
      const actions = options.querySelector('.group.actions')
      const act = (name) => actions.querySelector(`[data-action="${name}"]`)
      viewGroup.append(act('toggle-paste'))
      const share = act('share-current')
      share.classList.remove('btn-square')
      share.append(' Share')
      actions.append(act('copy-diff'), act('export-image'), share, act('save'))
    }
  },
  {
    id: 'view-menu',
    setup: async (page) => {
      await openViewMenu(page)
    },
    clip: async () => ({ x: 760, y: 28, width: 520, height: 250 }),
    patch: () => {
      for (const row of document.querySelectorAll('.toolbar .popover-row.off')) row.remove()
    },
    teardown: async (page) => {
      await page.keyboard.press('Escape')
    }
  },
  {
    id: 'diff-rows',
    setup: async (page) => {
      await showPanel(page, 'diffs')
      await page.mouse.move(1270, 790)
    },
    clip: async () => ({ x: 0, y: 108, width: 312, height: 290 }),
    patch: () => {
      for (const chip of document.querySelectorAll('.state-chip.left')) {
        const hours = chip.textContent.trim().split(' ')[0]
        const meta = chip.closest('.lines').querySelector('.row-meta')
        const kind = meta.querySelector('.row-kind')
        kind.textContent = `${kind.textContent.trim()} · ${hours} left`
        chip.remove()
      }
    }
  },
  {
    id: 'keys-panel',
    setup: async (page) => {
      await showPanel(page, 'keys')
      await page.locator('.keys .key').nth(1).hover()
    },
    clip: async () => ({ x: 0, y: 232, width: 312, height: 330 }),
    patch: () => {
      const head = document.querySelector('.trusted-head')
      const title = head.querySelector('h3')
      const paste = head.querySelectorAll('button')[1]
      const count = document.createElement('span')
      count.textContent = title.textContent.split('·')[1].trim()
      count.style.cssText = 'color: var(--text-meta); font-weight: 400; margin-left: 6px;'
      title.textContent = 'Trusted'
      title.append(count)
      title.style.marginRight = 'auto'
      paste.lastChild.remove()
      paste.classList.add('btn-square')
      for (const print of document.querySelectorAll('.keys .fp')) {
        print.style.cssText =
          'white-space: nowrap; font-size: var(--font-xs); letter-spacing: -0.02em;'
      }
      for (const key of document.querySelectorAll('.keys .key')) {
        key.style.position = 'relative'
        const isHovered = key === document.querySelectorAll('.keys .key')[1]
        const icons = [...key.querySelectorAll(':scope > .icon')]
        icons.forEach((icon, place) => {
          icon.style.cssText = `position: absolute; top: 4px; right: ${String((icons.length - 1 - place) * 28)}px; background: var(--bg-panel); opacity: ${isHovered ? '1' : '0'};`
        })
      }
    }
  },
  {
    id: 'save-dialog',
    setup: async (page, ids) => {
      await showPanel(page, 'home')
      await openDialog('save-diff')(page, ids)
    },
    clip: (page) => boxOf(page, '.dialog'),
    patch: () => {
      const dialog = [...document.querySelectorAll('.dialog')].at(-1)
      const name = dialog.querySelector('input[type="text"]')
      name.value = 'replicas: 3'
      name.setSelectionRange(0, name.value.length)
      dialog.querySelector('.tag-section .hint').remove()
      dialog.querySelector('.cap').remove()
      const word = document.querySelector('.home-row .tag-word, .row-meta .tag-word')
      for (const chip of dialog.querySelectorAll('.tag-chip')) {
        const tag = word.cloneNode(true)
        tag.style.setProperty('--tc', chip.style.getPropertyValue('--tc'))
        tag.querySelector('.tw-label').textContent = chip.textContent.trim()
        chip.replaceChildren(tag)
        chip.style.cssText = `${chip.style.cssText}; border: 0; background: none; padding: 2px 4px; font-weight: 400;`
      }
      dialog.querySelector('.toggle').remove()
      dialog.querySelector('.secure-note').remove()
      const select = dialog.querySelector('select')
      const forever = document.createElement('option')
      forever.textContent = 'Until I delete it'
      forever.value = '0'
      select.prepend(forever)
      select.value = '24'
      select.parentElement.firstChild.textContent = 'Keep for '
    }
  },
  {
    id: 'settings-nav',
    setup: openDialog('settings-behaviour'),
    clip: async (page) => {
      const box = await boxOf(page, '.dialog', 0)
      return { x: box.x, y: box.y, width: 560, height: 560 }
    },
    patch: () => {
      const groups = {
        General: ['Appearance', 'Behaviour', 'Tours', 'Shortcuts'],
        Integrations: ['Languages', 'Claude', 'Terminal', 'Email', 'Network'],
        Data: ['Storage', 'Limits', 'Logs']
      }
      const nav = document.querySelector('.settings-nav')
      const child = nav.querySelector('.nav-child:not(.active)')
      for (const group of nav.querySelectorAll('.nav-group')) {
        const head = group.querySelector('.nav-group-row')
        const label = head.querySelector('.nav-label').textContent.trim()
        head.querySelector('svg').remove()
        head.style.cssText =
          'font-size: var(--font-xs); color: var(--text-meta); pointer-events: none; min-height: 0; height: 22px; margin-top: 8px; font-weight: 500;'
        const shown = [...group.querySelectorAll('.nav-child')].map((row) => row.textContent.trim())
        for (const name of groups[label]) {
          if (shown.includes(name)) continue
          const row = child.cloneNode(true)
          row.querySelector('.nav-label').textContent = name
          group.append(row)
        }
        for (const row of group.querySelectorAll('.nav-child')) row.style.paddingLeft = '10px'
      }
    }
  },
  {
    id: 'settings-storage',
    setup: openDialog('settings-storage'),
    clip: async (page) => {
      const box = await boxOf(page, '.settings-pane', 8)
      return { ...box, height: Math.min(box.height, 470) }
    },
    patch: () => {
      const pane = document.querySelector('.settings-pane')
      const say = (selector, from, to) => {
        const found = [...pane.querySelectorAll(selector)].find((node) =>
          node.textContent.includes(from)
        )
        if (to === null) found.remove()
        else found.textContent = to
      }
      say(
        '.dialog-note',
        'Where saved diffs',
        'Saved diffs, snippets and keys are kept here. Changing it restarts Diff Bro.'
      )
      say('.setting-note', 'Changing the folder', null)
      say('.dialog-note', 'Keeps a rolling copy', 'A rolling copy of your snippets and kept diffs.')
      say('.setting-note', 'Taken after a save', null)
      say('.setting-note', 'On by default', 'Turning it off forgets the ones already stored.')
      say('.setting-note', 'Off by default', 'An unsaved comparison always asks first.')
      const actions = pane.querySelector('.dialog-actions')
      actions.style.cssText =
        'position: static; justify-content: flex-start; background: none; margin: 8px 0 0;'
      const change = actions.querySelector('.btn-primary')
      change.classList.remove('btn-primary')
      actions.prepend(change)
      for (const note of pane.querySelectorAll('.dialog-note')) note.style.margin = '0 0 8px'
      for (const heading of pane.querySelectorAll('h4')) {
        heading.style.cssText = 'font-size: var(--font-md); margin: 20px 0 6px;'
      }
      pane.querySelector('h4').style.marginTop = '0'
    }
  },
  {
    id: 'settings-limits',
    setup: openDialog('settings-limits'),
    clip: async (page) => {
      const box = await boxOf(page, '.settings-pane', 8)
      return { ...box, height: 250 }
    },
    patch: () => {
      const pane = document.querySelector('.settings-pane')
      for (const row of pane.querySelectorAll('label.row')) row.style.maxWidth = '420px'
      const note = pane.querySelector('.setting-note')
      note.textContent =
        'Higher limits cost speed. A diff taller than the image height is cut short.'
      note.style.cssText = 'max-width: 420px; margin-top: 10px;'
    }
  },
  {
    id: 'palette',
    setup: async (page) => {
      await closeEveryDialog(page)
      await inStores(page, `st('ui').showCommandPalette = true`)
      await page.waitForTimeout(300)
    },
    clip: async (page) => {
      const box = await boxOf(page, '.cp', 10)
      return { ...box, height: 420 }
    },
    patch: () => {
      let last = ''
      for (const row of document.querySelectorAll('.cp-list .cp-row')) {
        const group = row.querySelector('.cp-group')
        const label = group.textContent.trim()
        if (label !== last) {
          const head = document.createElement('li')
          head.textContent = label
          head.style.cssText = `${getComputedStyle(group).cssText}; display: block; width: auto; padding: 10px 12px 4px; color: var(--text-meta); font-size: var(--font-xs); text-transform: uppercase;`
          row.before(head)
          last = label
        }
        group.remove()
      }
    },
    teardown: async (page) => {
      await inStores(page, `st('ui').showCommandPalette = false`)
    }
  },
  {
    id: 'rail',
    setup: async (page) => {
      await closeEveryDialog(page)
      await showPanel(page, 'snippets')
      await page.mouse.move(1270, 790)
    },
    clip: async () => ({ x: 0, y: 28, width: 312, height: 140 }),
    patch: () => {
      const open = document.querySelector('.sidebar-nav .seg-opt.on')
      const label = document.createElement('span')
      label.textContent = open.getAttribute('aria-label')
      label.style.cssText = 'font-size: var(--font-sm); font-weight: 500;'
      open.append(label)
      open.style.cssText = 'flex: 2.4 1 0; gap: 6px;'
    }
  }
]

async function capture(page, finding, state) {
  for (const theme of state === 'before' ? SHOWN : THEMES) {
    await setTheme(page, theme)
    await page.screenshot({
      path: `${OUT}/${finding.id}-${state}-${theme}.png`,
      clip: scaled(await finding.clip(page))
    })
  }
}

async function render(page, finding, ids) {
  await closeEveryDialog(page)
  await finding.setup(page, ids)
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

test('audit proposals: before and after', async ({ app, page }) => {
  test.setTimeout(900_000)
  mkdirSync(OUT, { recursive: true })
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(2)
  })
  await page.setViewportSize({ width: 2560, height: 1600 })
  await seedDemoLibrary(page)
  const ids = await seedLibrary(page)
  for (const finding of FINDINGS) await render(page, finding, ids)
})
