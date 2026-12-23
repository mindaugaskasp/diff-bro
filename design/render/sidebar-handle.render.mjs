import { test, showPanel } from '../../tests/e2e/Support/fixtures.ts'
import { inStores } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync } from 'node:fs'

// The sidebar's show and hide handle: as it is, and two ways it could be, on the live app.
const OUT = 'design/render/out/sidebar-handle'
const ONLY = process.env.ONLY?.split(',')
const SEAM = { x: 150, y: 280, width: 420, height: 240 }
const CORNER = { x: 0, y: 0, width: 560, height: 260 }
const PANEL_ICON =
  '<svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:1em;height:1em"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>'

const scaled = (clip) => ({
  x: clip.x * 2,
  y: clip.y * 2,
  width: clip.width * 2,
  height: clip.height * 2
})

const collapse = (page, isCollapsed) =>
  inStores(page, `st('settings').setSidebarCollapsed(a)`, isCollapsed)

const quietPill = () => {
  const look = document.createElement('style')
  look.textContent =
    '.saved{overflow:visible !important}.sidebar-handle{right:-8px !important;width:14px !important;height:36px !important;border:0 !important;border-radius:var(--radius-pill) !important;background:var(--bg-elevated) !important;box-shadow:var(--shadow-2) !important;opacity:1 !important}.usb-grip{background:var(--accent) !important;width:2px !important}'
  document.head.append(look)
}

const toolbarToggle = (icon) => {
  const look = document.createElement('style')
  look.textContent =
    '.edge-pill{display:none !important}.usb-grip{background:var(--accent) !important;width:2px !important}'
  document.head.append(look)
  const toggle = document.createElement('button')
  toggle.className = 'btn btn-icon btn-sm'
  toggle.style.cssText = 'flex:none;margin:0 var(--space-1);color:var(--text)'
  toggle.insertAdjacentHTML('afterbegin', icon)
  document.querySelector('.topbar').prepend(toggle)
}

const iconRail = () => {
  const icons = [...document.querySelectorAll('.sidebar-nav .seg-opt svg')].map(
    (icon) => icon.outerHTML
  )
  const rail = document.createElement('div')
  rail.style.cssText =
    'flex:none;width:44px;display:flex;flex-direction:column;align-items:center;gap:var(--space-1);padding:var(--space-2) 0;background:var(--bg-panel);border-right:1px solid var(--border)'
  for (const [place, icon] of icons.entries()) {
    const button = document.createElement('button')
    button.className = 'btn btn-icon'
    button.style.cssText = `color:var(${place === 0 ? '--text' : '--text-dim'});${place === 0 ? 'background:var(--btn-face)' : ''}`
    button.insertAdjacentHTML('afterbegin', icon)
    rail.append(button)
  }
  document.querySelector('.saved').style.display = 'none'
  document.querySelector('.body').prepend(rail)
}

const grabber = (isHot) => {
  const look = document.createElement('style')
  look.textContent = `.saved{overflow:visible !important}.usb-grip{background:${isHot ? 'var(--accent)' : 'transparent'} !important;width:2px !important}.sidebar-handle{opacity:1 !important;right:${isHot ? '-8px' : '-3px'} !important;width:${isHot ? '14px' : '5px'} !important;height:44px !important;border:0 !important;border-radius:var(--radius-pill) !important;background:${isHot ? 'var(--bg-elevated)' : 'var(--btn-edge)'} !important;box-shadow:${isHot ? 'var(--shadow-2)' : 'none'} !important}.sidebar-handle svg{display:${isHot ? 'block' : 'none'} !important}`
  document.head.append(look)
}

const peek = () => {
  const look = document.createElement('style')
  look.textContent =
    '.saved{position:absolute !important;top:0;bottom:0;left:0;z-index:50;box-shadow:10px 0 28px rgb(var(--shadow-rgb) / 0.45) !important}.edge-pill{display:none !important}.usb-grip{background:transparent !important}'
  document.head.append(look)
}

const PIN_ICON =
  '<svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:1em;height:1em"><path d="M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z"/></svg>'

const hoverRail = ([panel, pin]) => {
  const icons = [...document.querySelectorAll('.sidebar-nav .seg-opt svg')].map(
    (icon) => icon.outerHTML
  )
  const rail = document.createElement('div')
  rail.style.cssText =
    'flex:none;width:44px;display:flex;flex-direction:column;align-items:center;gap:var(--space-1);padding:var(--space-2) 0;background:var(--bg-panel);border-right:1px solid var(--border)'
  for (const [place, icon] of icons.entries()) {
    const button = document.createElement('button')
    button.className = 'btn btn-icon'
    button.style.cssText = `color:var(${place === 0 ? '--text' : '--text-dim'});${place === 0 ? 'background:var(--btn-face)' : ''}`
    button.insertAdjacentHTML('afterbegin', icon)
    rail.append(button)
  }
  document.querySelector('.body').prepend(rail)
  const look = document.createElement('style')
  look.textContent =
    '.saved{position:absolute !important;top:0;bottom:0;left:44px;z-index:50;box-shadow:10px 0 28px rgb(var(--shadow-rgb) / 0.45) !important}.edge-pill{display:none !important}.usb-grip{background:transparent !important}.sidebar-nav .seg-field{display:none !important}'
  document.head.append(look)
  const head = document.querySelector('.sidebar-nav')
  const title = document.createElement('span')
  title.textContent = 'Home'
  title.style.cssText =
    'flex:1;padding:0 var(--space-3);font-size:var(--font-md);font-weight:600;color:var(--text)'
  const keep = document.createElement('button')
  keep.className = 'btn btn-icon btn-sm'
  keep.style.cssText = 'flex:none;margin-right:var(--space-2);color:var(--text)'
  keep.insertAdjacentHTML('afterbegin', pin)
  head.append(title, keep)
  void panel
}

const floatingChip = (panel) => {
  const chip = document.createElement('button')
  chip.className = 'btn'
  chip.style.cssText =
    'position:fixed;top:40px;left:12px;z-index:50;gap:var(--space-2);background:var(--bg-raised);border:1px solid var(--border);border-radius:var(--radius-lg);box-shadow:var(--shadow-2);color:var(--text)'
  chip.insertAdjacentHTML('afterbegin', panel)
  chip.append('Library')
  const count = document.createElement('span')
  count.className = 'count-chip'
  count.textContent = '11'
  chip.append(count)
  document.body.append(chip)
}

const headerButton = (panel) => {
  const look = document.createElement('style')
  look.textContent =
    '.edge-pill{display:none !important}.usb-grip{background:transparent !important}.sidebar-nav .seg-field{flex:1;min-width:0}'
  document.head.append(look)
  const button = document.createElement('button')
  button.className = 'btn btn-icon btn-sm'
  button.style.cssText = 'flex:none;margin:0 var(--space-2) 0 var(--space-1);color:var(--text-dim)'
  button.insertAdjacentHTML('afterbegin', panel)
  document.querySelector('.sidebar-nav').append(button)
}

const cornerButton = ([panel, isOpen]) => {
  const look = document.createElement('style')
  look.textContent =
    '.edge-pill{display:none !important}.usb-grip{background:transparent !important}'
  document.head.append(look)
  const button = document.createElement('button')
  button.className = 'btn btn-icon btn-sm'
  button.style.cssText = `position:fixed;left:8px;bottom:8px;z-index:50;color:var(--text-dim);${isOpen ? '' : 'background:var(--bg-raised);border:1px solid var(--border);box-shadow:var(--shadow-1)'}`
  button.insertAdjacentHTML('afterbegin', panel)
  document.body.append(button)
}

const miniSidebar = () => {
  const look = document.createElement('style')
  look.textContent =
    '.saved{width:56px !important;overflow:hidden !important}.edge-pill{display:none !important}.usb-grip{background:var(--accent) !important;width:2px !important}.sidebar-nav .seg-opt:not(.on){display:none !important}.sidebar-nav .seg-name{display:none !important}.usb-top{visibility:hidden}.saved h2,.saved h3,.saved h4,.saved .group-head,.saved .home-head,.saved .day-head{visibility:hidden}'
  document.head.append(look)
}

const GLYPH = {
  paneShown:
    '<svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:1em;height:1em"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/><path d="M5 4h4v16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor" stroke="none" opacity="0.6"/></svg>',
  paneHidden:
    '<svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:1em;height:1em"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>',
  hide: '<svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:1em;height:1em"><path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/></svg>',
  show: '<svg class="app-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:1em;height:1em"><path d="m13 17 5-5-5-5M6 17l5-5-5-5"/></svg>'
}

// The toggle alone at the start of the top bar, ruled off from the tabs.
const aloneInTopBar = (icon) => {
  const look = document.createElement('style')
  look.textContent =
    '.edge-pill{display:none !important}.usb-grip{background:transparent !important}'
  document.head.append(look)
  const toggle = document.createElement('button')
  toggle.className = 'btn btn-icon btn-sm'
  toggle.style.cssText = 'flex:none;margin:0 var(--space-2);color:var(--text)'
  toggle.insertAdjacentHTML('afterbegin', icon)
  const rule = document.createElement('span')
  rule.style.cssText =
    'flex:none;width:1px;height:var(--chip-h);margin-right:var(--space-2);background:var(--border)'
  document.querySelector('.topbar').prepend(toggle, rule)
}

// The toggle in the window's top-left corner in both states: at the head of
// the sidebar while it is open, at the head of the top bar once it is hidden.
const inWindowCorner = ([icon, isOpen]) => {
  const look = document.createElement('style')
  look.textContent =
    '.edge-pill{display:none !important}.usb-grip{background:transparent !important}.sidebar-nav .seg-field{flex:1;min-width:0}.sidebar-nav .seg{width:100%}'
  document.head.append(look)
  const toggle = document.createElement('button')
  toggle.className = 'btn btn-icon btn-sm'
  toggle.style.cssText = `flex:none;margin:0 var(--space-1) 0 ${isOpen ? 'var(--space-2)' : '16px'};color:var(--text)`
  toggle.insertAdjacentHTML('afterbegin', icon)
  document.querySelector(isOpen ? '.sidebar-nav' : '.topbar').prepend(toggle)
}

const STATES = [
  {
    name: 'today-hover',
    clip: SEAM,
    stage: async (page) => {
      await collapse(page, false)
      await page.locator('.usb-grip').hover({ position: { x: 2, y: 400 } })
    }
  },
  {
    name: 'today-collapsed',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, true)
      await page.mouse.move(1400, 900)
    }
  },
  {
    name: 'today-collapsed-hover',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, true)
      await page.locator('.sidebar-strip').hover({ position: { x: 4, y: 130 } })
    }
  },
  {
    name: 'a-seam-pill',
    clip: SEAM,
    stage: async (page) => {
      await collapse(page, false)
      await page.locator('.usb-grip').hover({ position: { x: 2, y: 400 } })
      await page.evaluate(quietPill)
    }
  },
  {
    name: 'c-icon-rail',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(1400, 900)
      await page.evaluate(iconRail)
    }
  },
  {
    name: 'd-grabber-rest',
    clip: SEAM,
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(1400, 900)
      await page.evaluate(grabber, false)
    }
  },
  {
    name: 'd-grabber-hover',
    clip: SEAM,
    stage: async (page) => {
      await collapse(page, false)
      await page.locator('.usb-grip').hover({ position: { x: 2, y: 400 } })
      await page.evaluate(grabber, true)
    }
  },
  {
    name: 'e-peek',
    clip: { x: 0, y: 0, width: 640, height: 360 },
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(80, 1500)
      await page.evaluate(peek)
    }
  },
  {
    name: 'f-hover-rail',
    clip: { x: 0, y: 0, width: 640, height: 360 },
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(80, 1500)
      await page.evaluate(hoverRail, [PANEL_ICON, PIN_ICON])
    }
  },
  {
    name: 'g-floating-chip',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, true)
      await page.mouse.move(1400, 900)
      await page.evaluate(floatingChip, PANEL_ICON)
    }
  },
  {
    name: 'h-header-button',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(80, 1500)
      await page.evaluate(headerButton, PANEL_ICON)
    }
  },
  {
    name: 'i-corner-open',
    clip: { x: 0, y: 540, width: 560, height: 260 },
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(1400, 900)
      await page.evaluate(cornerButton, [PANEL_ICON, true])
    }
  },
  {
    name: 'i-corner-collapsed',
    clip: { x: 0, y: 540, width: 560, height: 260 },
    stage: async (page) => {
      await collapse(page, true)
      await page.mouse.move(1400, 900)
      await page.evaluate(cornerButton, [PANEL_ICON, false])
    }
  },
  {
    name: 'j-mini',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(1400, 900)
      await page.evaluate(miniSidebar)
    }
  },
  {
    name: 'b1-alone-open',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(1400, 900)
      await page.evaluate(aloneInTopBar, GLYPH.paneShown)
    }
  },
  {
    name: 'b1-alone-collapsed',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, true)
      await page.mouse.move(1400, 900)
      await page.evaluate(aloneInTopBar, GLYPH.paneHidden)
    }
  },
  {
    name: 'b2-corner-open',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(1400, 900)
      await page.evaluate(inWindowCorner, [GLYPH.paneShown, true])
    }
  },
  {
    name: 'b2-corner-collapsed',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, true)
      await page.mouse.move(1400, 900)
      await page.evaluate(inWindowCorner, [GLYPH.paneHidden, false])
    }
  },
  {
    name: 'b3-chevrons-open',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, false)
      await page.mouse.move(1400, 900)
      await page.evaluate(inWindowCorner, [GLYPH.hide, true])
    }
  },
  {
    name: 'b3-chevrons-collapsed',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, true)
      await page.mouse.move(1400, 900)
      await page.evaluate(inWindowCorner, [GLYPH.show, false])
    }
  },
  {
    name: 'b-toolbar-open',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, false)
      await page.locator('.usb-grip').hover({ position: { x: 2, y: 130 } })
      await page.evaluate(toolbarToggle, PANEL_ICON)
    }
  },
  {
    name: 'b-toolbar-collapsed',
    clip: CORNER,
    stage: async (page) => {
      await collapse(page, true)
      await page.mouse.move(1400, 900)
      await page.evaluate(toolbarToggle, PANEL_ICON)
    }
  }
]

test('sidebar handle: today and two proposals', async ({ app, page }) => {
  test.setTimeout(300_000)
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await seedDemoLibrary(page)
  await showPanel(page, 'home')
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(2)
  })
  await page.setViewportSize({ width: 2560, height: 1600 })
  for (const theme of ['dark', 'light']) {
    for (const state of STATES.filter((each) => !ONLY || ONLY.includes(each.name))) {
      await page.reload()
      await page.locator('.sidebar-nav, .sidebar-strip').first().waitFor()
      await inStores(page, `st('settings').setTheme(a)`, theme)
      await page.waitForTimeout(700)
      await state.stage(page)
      await page.waitForTimeout(500)
      await page.screenshot({ path: `${OUT}/${state.name}-${theme}.png`, clip: scaled(state.clip) })
    }
  }
  await collapse(page, false)
})
