import { rmSync } from 'node:fs'
import {
  test,
  expect,
  launchApp,
  freshUserDataDir,
  firstReadyPage,
  withoutLan
} from './fixtures.mjs'
import {
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary,
  seedTrustedKeys
} from './dialogOpeners.mjs'

const SIZES = {
  default: { width: 1400, height: 868 },
  minimum: { width: 1120, height: 640 }
}

// Each check runs in the page on the topmost panel, so each finds it itself.

function rowFaults() {
  const panel = [...document.querySelectorAll('.dialog')].at(-1)
  const style = getComputedStyle(panel)
  const box = panel.getBoundingClientRect()
  const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft)
  const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight)
  const name = (el) => el.innerText.trim().slice(0, 30)
  return [...panel.querySelectorAll('.dialog-actions')].flatMap((row) => {
    const buttons = [...row.querySelectorAll('button')].filter((b) => b.offsetWidth > 0)
    const edges = buttons.map((b) => b.getBoundingClientRect())
    const outside = buttons.filter(
      (_, at) => edges[at].left < left - 0.5 || edges[at].right > right + 0.5
    )
    const clipped = buttons.filter((b) => b.scrollWidth > b.clientWidth + 1)
    const main =
      buttons.find((b) => b.classList.contains('btn-primary')) ??
      buttons.find((b) => b.classList.contains('btn-destructive'))
    const rightmost = Math.max(...edges.map((edge) => edge.right))
    const isMainLast =
      !main || (buttons.at(-1) === main && main.getBoundingClientRect().right >= rightmost - 0.5)
    return [
      ...outside.map((b) => `"${name(b)}" leaves the panel's padding`),
      ...clipped.map((b) => `"${name(b)}" is clipped`),
      ...(isMainLast ? [] : [`"${name(main)}" is not the rightmost button`])
    ]
  })
}

// A field drawn as a box around a bare input is measured by its box; the pairing
// code is typed into an invisible input laid over its cells.
function fieldFaults() {
  const panel = [...document.querySelectorAll('.dialog')].at(-1)
  const boxes = '.field-search, .tagfield, .lang-field'
  const bare =
    'input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden], .code-input)'
  return [...panel.querySelectorAll(`${bare}, select, ${boxes}`)]
    .filter((field) => field.offsetWidth > 0 && !field.parentElement.closest(boxes))
    .map((field) => [field, field.getBoundingClientRect().height])
    .filter(([, height]) => Math.abs(height - 30) > 0.5)
    .map(([field, height]) => `${field.className || field.tagName} is ${height}px tall`)
}

function headerFaults() {
  const panel = [...document.querySelectorAll('.dialog')].at(-1)
  const title = panel.querySelector(':scope > .dialog-header h3')
  const close = panel.querySelector(':scope > .dialog-header .dialog-close')
  if (!title || !close) return []
  const range = document.createRange()
  range.selectNodeContents(title)
  const textRight = Math.max(...[...range.getClientRects()].map((line) => line.right))
  const gap = close.getBoundingClientRect().left - textRight
  return gap < 12 ? [`the title runs within ${gap.toFixed(1)}px of the close ×`] : []
}

function wordingFaults() {
  const panel = [...document.querySelectorAll('.dialog')].at(-1)
  const isCut = (el) => el.offsetWidth > 0 && el.scrollWidth > el.clientWidth
  const capitals = [...panel.querySelectorAll('.field-label')].filter(
    (label) => getComputedStyle(label).textTransform === 'uppercase'
  )
  const cut = [...panel.querySelectorAll('.nav-label, .rc-name')].filter(
    (label) => isCut(label) && (label.matches('.nav-label') || label.textContent === 'Ana Petrova')
  )
  return [
    ...capitals.map((label) => `"${label.textContent.trim()}" is set in capitals`),
    ...cut.map((label) => `"${label.textContent}" is cut short`)
  ]
}

const CHECKS = [rowFaults, fieldFaults, headerFaults, wordingFaults]

async function openAlone(page, opener) {
  await closeEveryDialog(page)
  await expect(page.locator('.dialog')).toHaveCount(0)
  await opener.open(page)
  const panel = page.locator('.dialog').last()
  await expect(panel, opener.id).toBeVisible()
  return panel
}

async function faultsOfEveryDialog(page, ids) {
  const found = {}
  for (const opener of dialogOpeners(ids)) {
    await openAlone(page, opener)
    // A dialog that fetches on open (the trust list, the own key) lays out again.
    await page.waitForTimeout(250)
    const faults = (await Promise.all(CHECKS.map((check) => page.evaluate(check)))).flat()
    if (faults.length) found[opener.id] = faults
  }
  return found
}

// One profile with trusted keys, a saved diff and two snippets, for the length of a test.
async function withLibrary(use) {
  const dir = withoutLan(freshUserDataDir())
  seedTrustedKeys(dir)
  const app = await launchApp(dir)
  try {
    const page = await firstReadyPage(app)
    await use(page, await seedLibrary(page))
  } finally {
    await app.close()
    rmSync(dir, { recursive: true, force: true })
  }
}

for (const locale of ['en', 'en-XA']) {
  test(`every dialog's buttons and fields fit, in ${locale}`, async () => {
    test.setTimeout(240_000)
    await withLibrary(async (page, ids) => {
      await inStores(page, `st('settings').setLocale(a)`, locale)
      const found = {}
      for (const [size, viewport] of Object.entries(SIZES)) {
        await page.setViewportSize(viewport)
        const faults = await faultsOfEveryDialog(page, ids)
        for (const [id, list] of Object.entries(faults)) found[`${id} @${size}`] = list
      }
      expect(found).toEqual({})
    })
  })
}

test('every dialog takes focus each time it opens', async () => {
  test.setTimeout(240_000)
  await withLibrary(async (page, ids) => {
    const unfocused = []
    const twice = dialogOpeners(ids).flatMap((opener) => [
      [opener, 'first'],
      [opener, 'second']
    ])
    for (const [opener, time] of twice) {
      const panel = await openAlone(page, opener)
      await page.waitForTimeout(150)
      const isInside = await panel.evaluate((el) => el.contains(document.activeElement))
      if (!isInside) unfocused.push(`${opener.id} (${time})`)
    }
    expect(unfocused).toEqual([])
  })
})

test('a recipient’s name keeps its width beside “Not on this network”', async () => {
  await withLibrary(async (page, ids) => {
    for (const locale of ['en', 'en-XA']) {
      await inStores(page, `st('settings').setLocale(a)`, locale)
      await closeEveryDialog(page)
      await inStores(page, `st('share').shareSnippet(a)`, ids.s2)
      const ana = page.locator('.rc-name', { hasText: 'Ana Petrova' })
      await expect(page.locator('.rc-net').first()).toBeVisible()
      expect(await ana.evaluate((el) => el.scrollWidth - el.clientWidth), locale).toBe(0)
    }
  })
})

const HOLDING_INPUT = [
  'save-diff',
  'backup',
  'restore',
  'snippet-export',
  'snippet-import',
  'snippet-fill',
  'add-trusted-key',
  'share-key'
]

test('Escape keeps a dialog that holds what was typed into it', async () => {
  test.setTimeout(120_000)
  await withLibrary(async (page, ids) => {
    const closed = []
    for (const opener of dialogOpeners(ids).filter(({ id }) => HOLDING_INPUT.includes(id))) {
      const panel = await openAlone(page, opener)
      await panel.locator('input:not([type=checkbox])').first().fill('typed')
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      if (!(await panel.isVisible())) closed.push(opener.id)
    }
    expect(closed).toEqual([])
  })
})
