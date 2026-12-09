import { mkdirSync } from 'node:fs'
import { test, showPanel, clickAppMenuItem } from '../../e2e/fixtures.mjs'
import { SNIPPETS, savedDiffs, externalDiffs } from '../../scripts/lib/seedData.mjs'
import { CSS, ICON, KIND } from './overlays/276.mjs'

// #276: icon wells, kind line, quiet tag headers and the Quick Look order, drawn
// over the app as it stood BEFORE the build. Each patch skips what the app now
// renders itself, so the file still runs once slices land.
const OUT = 'design/render/out/276'
const PALETTE = ['#e9687e', '#c18f00', '#18b46d', '#00a7d8', '#a87eeb', '#ea6c5a', '#aa9a00']
const FORMATS = ['json', 'xml', 'excel', 'yaml', 'sql', 'csv', 'mermaid', 'markdown']

async function seedStores({ snippets, diffs, palette, formats }) {
  const tags = {}
  const ensure = (names) =>
    [...new Set(names.map((n) => String(n).trim().toLowerCase()))].map((n) => {
      tags[n] ??= { color: palette[Object.keys(tags).length % palette.length], rank: 0 }
      return n
    })
  const boxed = async (text, aad) => {
    const box = await window.api.vaultEncrypt(text, aad)
    if (box?.error) throw new Error('vault key unavailable: ' + box.error)
    return { iv: box.iv, data: box.data }
  }
  let at = Date.now()
  const snippetEntries = []
  for (const s of snippets) {
    const head = {
      id: crypto.randomUUID(),
      aadSalt: crypto.randomUUID(),
      createdAt: (at -= 3 * 3600_000)
    }
    const box = await boxed(s.content, [head.id, head.aadSalt, head.createdAt].join('|'))
    const rest = {
      language: s.language,
      detected: s.language,
      favorite: !!s.favorite,
      tags: ensure(s.tags)
    }
    snippetEntries.push({ ...head, name: s.name, ...rest, ...box })
  }
  if (snippetEntries[4]) snippetEntries[4].color = 'rose'
  const vaultEntries = []
  for (const d of diffs) {
    const head = {
      id: crypto.randomUUID(),
      createdAt: d.createdAt,
      expiresAt: d.expiresAt,
      from: d.from ?? null
    }
    const aad = [head.id, head.createdAt, head.expiresAt, head.from ?? ''].join('|')
    const format = d.tags.find((x) => formats.includes(x)) ?? null
    const rest = { format, favorite: !!d.favorite, tags: ensure(d.tags) }
    vaultEntries.push({
      ...head,
      name: d.name,
      ...rest,
      ...(await boxed(JSON.stringify(d.payload), aad))
    })
  }
  await window.api.storeSave('snippets', JSON.stringify({ tags, entries: snippetEntries }))
  await window.api.storeSave('vault', JSON.stringify({ entries: vaultEntries }))
}

async function seed(page) {
  const now = Date.now()
  const diffs = [...savedDiffs(now), ...externalDiffs(now)]
  await page.evaluate(seedStores, { snippets: SNIPPETS, diffs, palette: PALETTE, formats: FORMATS })
  await page.reload()
  await page.locator('.usb-panel').waitFor({ state: 'visible' })
}

function applyTheme({ css, theme }) {
  document.documentElement.dataset.theme = theme
  if (document.getElementById('dk-276')) return
  const el = document.createElement('style')
  el.id = 'dk-276'
  el.textContent = css
  document.head.appendChild(el)
}

function patchRows({ icons, kinds }) {
  const NS = 'http://www.w3.org/2000/svg'
  const draw = (host, d) => {
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('class', 'app-icon dk-icon')
    const path = document.createElementNS(NS, 'path')
    path.setAttribute('d', d)
    svg.appendChild(path)
    host.replaceChildren(svg)
  }
  for (const mark of document.querySelectorAll('.monogram:not([data-dk])')) {
    const row = mark.closest('.row, .diff, .ql-res')
    if (!row || row.matches('.section, .sub, .ql-res-create')) continue
    const [icon, kind] = kinds[mark.textContent.trim()] ?? kinds['']
    mark.dataset.dk = '1'
    mark.classList.add('glyph-well')
    mark.dataset.hue ??= 'snippet'
    draw(mark, icons[icon])
    const meta = row.querySelector('.row-2-meta, .l2')
    if (!meta) continue
    meta.querySelector('.untagged')?.remove()
    const word = document.createElement('span')
    word.className = 'dk-kind'
    word.textContent = kind
    meta.prepend(word)
  }
}

function patchLauncher({ favorites, tools }) {
  const list = document.querySelector('.ql-results')
  if (!list || list.dataset.dk) return
  list.dataset.dk = '1'
  const el = (tag, cls, text = '') =>
    Object.assign(document.createElement(tag), { className: cls, textContent: text })
  const rows = [...list.querySelectorAll('.ql-res')]
  const header = rows.find((r) => r.classList.contains('section'))
  const snippets = rows.filter((r) => r !== header)
  const isPinned = (r) => favorites.includes(r.querySelector('.ql-name').textContent.trim())
  const pinned = snippets.filter(isPinned)
  const recent = snippets.filter((r) => !isPinned(r))
  rows.forEach((r) => r.classList.remove('sel'))
  const toolRow = ([name, group]) => {
    const row = recent[0].cloneNode(true)
    row.classList.add('dk-tool')
    row.querySelector('.ql-name').textContent = name
    row.querySelector('.tag-word')?.remove()
    row.querySelector('.ql-kind').textContent = group
    return row
  }
  list.append(
    el('li', 'dk-label', 'Pinned'),
    ...pinned,
    el('li', 'dk-label', 'Recent'),
    ...recent.slice(0, 2)
  )
  list.append(el('li', 'dk-label', 'Tools'), ...tools.map(toolRow))
  recent.slice(2).forEach((r) => r.remove())
  if (header) {
    header.querySelector('.ql-name').textContent = 'All tools'
    list.append(header)
  }
  const first = pinned[0] ?? recent[0]
  first.classList.add('sel')
  const hint = el('span', 'dk-hint', 'Edit ')
  hint.append(el('span', 'ql-kbd', '↵'))
  first.append(hint)
  const foot = el('div', 'dk-foot')
  const keys = [
    ['↑↓', 'Navigate'],
    ['↵', 'Edit'],
    ['Ctrl+C', 'Copy'],
    ['Ctrl+↵', 'Open in Diff Bro'],
    ['Ctrl+N', 'New'],
    ['esc', 'Close']
  ]
  for (const [key, label] of keys) {
    const item = el('span', '')
    item.append(el('span', 'ql-kbd', key), ` ${label}`)
    foot.append(item)
  }
  document.querySelector('.ql').append(foot)
}

test('#276 sidebar and quick look, light and dark', async ({ app, page }) => {
  mkdirSync(OUT, { recursive: true })
  await seed(page)
  for (const theme of ['light', 'dark']) {
    for (const panel of ['snippets', 'diffs']) {
      await page.evaluate(applyTheme, { css: CSS, theme })
      await showPanel(page, panel)
      await page.locator('.usb-scroll .ts-head').first().waitFor()
      await page.evaluate(patchRows, { icons: ICON, kinds: KIND })
      await page.locator('.saved').screenshot({ path: `${OUT}/sidebar-${panel}-${theme}.png` })
    }
  }
  const [launcher] = await Promise.all([
    app.waitForEvent('window'),
    clickAppMenuItem(app, 'Quick Look-up')
  ])
  await launcher.locator('.ql-res').first().waitFor()
  const favorites = SNIPPETS.filter((s) => s.favorite).map((s) => s.name)
  const tools = [
    ['JSON', 'Format'],
    ['Base64', 'Encode'],
    ['UUID', 'Generate']
  ]
  for (const theme of ['light', 'dark']) {
    await launcher.evaluate(applyTheme, { css: CSS, theme })
    await launcher.evaluate(patchRows, { icons: ICON, kinds: KIND })
    await launcher.evaluate(patchLauncher, { favorites, tools })
    await launcher.mouse.move(700, 470)
    await launcher.screenshot({ path: `${OUT}/quicklook-${theme}.png`, omitBackground: true })
  }
})
