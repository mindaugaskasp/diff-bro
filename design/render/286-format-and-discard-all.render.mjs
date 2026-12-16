import { mkdirSync } from 'node:fs'
import { test, showPanel, openNewSnippet, docActions, expect } from '../../tests/e2e/Support/fixtures.ts'

// #286 and #287, drawn over the app as it stood before either was built.
const OUT = 'design/render/out/286'
const JSON_BODY = '{"user":{"id":42,"name":"Ana","roles":["admin","dev"]},"ok":true}'
const PROPOSALS = ['Rollback', 'Restart api', 'Drain a node', 'Tail the logs'].map((name, i) => ({
  id: `p${i}`,
  kind: 'snippet',
  name,
  tags: ['ops']
}))

async function openJsonSnippet(page) {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill('API response sample')
  await editor.locator('.editor').click()
  await page.keyboard.insertText(JSON_BODY)
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
  await showPanel(page, 'snippets')
  await page.locator('.snippets-section .row', { hasText: 'API response sample' }).first().click()
  await page.locator('.editor-status').waitFor()
}

function drawFormat(where) {
  document.querySelectorAll('.dk-format').forEach((el) => el.remove())
  if (where === 'today') return
  const el = (tag, cls, text = '') =>
    Object.assign(document.createElement(tag), { className: cls, textContent: text })
  const group = el('span', 'dk-format')
  group.style.cssText = 'display: inline-flex; align-items: center; gap: var(--space-2)'
  const select = el('select', where === 'toolbar' ? 'btn btn-sm' : 'lang-select')
  for (const type of ['JSON', 'XML', 'SQL']) select.append(el('option', '', type))
  if (where === 'status') {
    select.style.cssText =
      'appearance: none; border: 0; background: transparent; padding: 0; font: inherit; color: var(--text-meta); text-decoration: underline; text-underline-offset: 3px'
  }
  group.append(select, el('button', where === 'toolbar' ? 'btn btn-sm' : 'es-btn', 'Format'))
  if (where === 'toolbar') return document.querySelector('#toolbar-doc-actions').prepend(group)
  const side = document.querySelectorAll('.editor-status .es-side')[1]
  group.append(el('span', '', '·'))
  side.insertBefore(group, side.querySelector('.es-lang'))
}

function seedProposals(proposals) {
  const pinia = document.querySelector('#app').__vue_app__.config.globalProperties.$pinia
  pinia._s.get('claude').inbox = proposals
}

function drawDiscardAll({ as, withDialog }) {
  const el = (tag, cls, text = '') =>
    Object.assign(document.createElement(tag), { className: cls, textContent: text })
  document.querySelectorAll('.dk-all, .dk-dialog').forEach((node) => node.remove())
  const head = document.querySelector('.proposals .pg-head')
  const title = head.querySelector('.pg-title')
  title.style.whiteSpace = 'nowrap'
  head.querySelector('.dk-count')?.remove()
  title.textContent = as === 'fit' ? 'From Claude' : 'From Claude · 4'
  if (as === 'fit') {
    title.style.flex = 'none'
    const chip = el('span', 'count-chip dk-count', '4')
    chip.style.marginRight = 'auto'
    title.after(chip)
    head.style.gap = 'var(--space-1)'
  }
  const all = el('button', as === 'icon' ? 'btn btn-icon dk-all' : 'btn btn-sm btn-ghost dk-all')
  if (as === 'icon') {
    const NS = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('class', 'app-icon')
    svg.style.cssText =
      'fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round'
    const path = document.createElementNS(NS, 'path')
    path.setAttribute(
      'd',
      'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'
    )
    svg.append(path)
    all.append(svg)
  } else {
    all.textContent = 'Discard all'
    if (as === 'fit') all.style.padding = '0 var(--space-2)'
  }
  head.insertBefore(all, head.lastElementChild)
  if (!withDialog) return
  const backdrop = el('div', 'dialog-backdrop dk-dialog')
  const dialog = el('div', 'dialog')
  dialog.style.width = '420px'
  const header = el('div', 'dialog-header')
  header.append(el('h3', '', 'Discard all proposals?'))
  const body = el('div', 'dialog-body')
  body.append(el('p', 'dialog-note', '4 proposals from Claude will be discarded.'))
  const actions = el('div', 'dialog-actions')
  actions.append(
    el('span', 'spacer'),
    el('button', 'btn btn-ghost', 'Cancel'),
    el('button', 'btn btn-primary', 'Discard all')
  )
  dialog.append(header, body, actions)
  backdrop.append(dialog)
  document.body.append(backdrop)
}

test('#286 format placement, #287 discard all', async ({ page }) => {
  mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1280, height: 520 })
  await openJsonSnippet(page)
  for (const where of ['today', 'toolbar', 'status']) {
    await page.evaluate(drawFormat, where)
    await page.mouse.move(700, 300)
    await page.screenshot({ path: `${OUT}/format-${where}.png` })
  }
  await page.evaluate(drawFormat, 'today')
  await page.evaluate(seedProposals, PROPOSALS)
  await page.locator('.proposals .pg-head').waitFor()
  for (const state of [
    { name: 'text', as: 'text', withDialog: false },
    { name: 'icon', as: 'icon', withDialog: false },
    { name: 'fit', as: 'fit', withDialog: false },
    { name: 'dialog', as: 'text', withDialog: true }
  ]) {
    await page.evaluate(drawDiscardAll, state)
    await page.screenshot({ path: `${OUT}/discard-all-${state.name}.png` })
  }
})
