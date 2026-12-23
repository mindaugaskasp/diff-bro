import type { Page } from '@playwright/test'
import { DIM, HOVER_STEP, TEXT } from './floors.ts'
import { closeReviewSnippet, openReviewSnippet, showPanel, stayOpen } from './pageSteps.ts'
import type { Surface } from './Surface.ts'

async function pinFirstTool(page: Page): Promise<void> {
  await showPanel(page, 'tools')
  const cell = page.locator('.tt-cell').first()
  await cell.hover()
  await cell.locator('.tt-pin').click()
}

const sidebarHome: Surface = {
  name: 'sidebar-home',
  open: async (page) => {
    await pinFirstTool(page)
    await showPanel(page, 'home')
    await page.locator('.home-row').first().waitFor()
    await page.locator('.home-item:not(.home-pin)').first().hover()
  },
  close: async (page) => {
    await showPanel(page, 'tools')
    await page.locator('.tt-pin.on').first().click()
    await showPanel(page, 'home')
  },
  probes: {
    'segment glyph': ['.sidebar-nav .seg-opt:not(.on)', DIM],
    'segment glyph, open': ['.sidebar-nav .seg-opt.on', DIM],
    'open segment on its track': ['.sidebar-nav .seg-opt.on', HOVER_STEP, 'step'],
    'sidebar toggle glyph': ['.topbar .sidebar-toggle', DIM],
    'sidebar toggle face, hovered': ['.topbar .sidebar-toggle', HOVER_STEP, 'step', 'hover'],
    'day label': ['.home-day', TEXT],
    'recent name': ['.home-row .row-2-name', TEXT],
    'recent meta': ['.home-row .row-2-meta', TEXT],
    'recent tag word': ['.home-row .tag-word .tw-label', TEXT],
    'glyph on its well': ['.home-row .glyph-well', TEXT],
    'pinned tool name': ['.home-pin .tile .row-2-name', TEXT],
    'delete, shown': ['.home-item:hover .home-delete', DIM]
  }
}

const presentationExit: Surface = {
  name: 'presentation-exit',
  open: async (page) => {
    await openReviewSnippet(page)
    await page.getByTestId('toolbar-present').click()
    await page.locator('.present-exit').waitFor()
  },
  close: async (page) => {
    await page.keyboard.press('Escape')
    await page.locator('.present-exit').waitFor({ state: 'detached' })
    await closeReviewSnippet(page)
  },
  probes: { 'exit label at rest': ['.present-exit', TEXT] }
}

const diffsSwitch: Surface = {
  name: 'diffs-switch',
  open: async (page) => {
    await showPanel(page, 'diffs')
    await page.locator('.whose-opt.on').waitFor()
  },
  close: stayOpen,
  probes: {
    'chosen label': ['.whose-opt.on', TEXT],
    'other label': ['.whose-opt:not(.on)', TEXT],
    'chosen underline': ['.whose-opt.on', DIM, 'shadow'],
    'count on the chosen': ['.whose-opt.on .count-chip', TEXT],
    'count on the other': ['.whose-opt:not(.on) .count-chip', TEXT],
    'toggle wash, hovered': ['.whose-opt:not(.on)', HOVER_STEP, 'step', 'hover'],
    'toggle label, hovered': ['.whose-opt:not(.on)', TEXT, 'text', 'hover']
  }
}

const sidebarTools: Surface = {
  name: 'sidebar-tools',
  open: async (page) => {
    await pinFirstTool(page)
    await page.locator('.tt-cell').nth(2).hover()
  },
  close: async (page) => {
    await page.locator('.tt-pin.on').first().click()
    await showPanel(page, 'home')
  },
  probes: {
    'tool name': ['.tt-tile .tt-name', TEXT],
    'group label': ['.tt-head', TEXT],
    'glyph on its well': ['.tt-tile .glyph-well', TEXT],
    'star, pinned': ['.tt-pin.on', DIM],
    'tile face, hovered': ['.tt-tile', HOVER_STEP, 'step', 'hover'],
    'tool name, hovered': ['.tt-tile', TEXT, 'text', 'hover'],
    'Pinned group star': ['.tt-star', DIM]
  }
}

const tagScopeList: Surface = {
  name: 'tag-scope-list',
  open: async (page) => {
    await showPanel(page, 'snippets')
    await page.locator('.usb-top input[type="search"]').fill('#')
    await page.locator('.scope-list li').first().waitFor()
  },
  close: async (page) => {
    await page.locator('.usb-top input[type="search"]').fill('')
    await showPanel(page, 'home')
  },
  probes: {
    'tag word, selected': ['.scope-list li.on .tw-label', TEXT],
    'tag count, selected': ['.scope-list li.on .scope-count', TEXT],
    'tag word': ['.scope-list li:not(.on) .tw-label', TEXT],
    'tag count': ['.scope-list li:not(.on) .scope-count', TEXT]
  }
}

export const SIDEBAR_SURFACES: readonly Surface[] = [
  tagScopeList,
  sidebarHome,
  presentationExit,
  diffsSwitch,
  sidebarTools
]
