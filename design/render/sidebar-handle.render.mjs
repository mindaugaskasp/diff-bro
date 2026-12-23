import { test, showPanel } from '../../tests/e2e/Support/fixtures.ts'
import { inStores } from '../../tests/e2e/Support/dialogOpeners.ts'
import { seedLibrary as seedDemoLibrary } from '../../scripts/lib/screenshots/seedLibrary.ts'
import { mkdirSync } from 'node:fs'

// The sidebar's show and hide handle: as it is, and two ways it could be, on the live app.
const OUT = 'design/render/out/sidebar-handle'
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
    for (const state of STATES) {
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
