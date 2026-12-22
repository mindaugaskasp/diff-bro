import type { Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  test,
  withoutLan
} from '../../../Support/fixtures.ts'
import {
  type DialogOpener,
  type LibraryIds,
  closeEveryDialog,
  dialogOpeners,
  inStores,
  seedLibrary,
  seedTrustedKeys
} from '../../../Support/dialogOpeners.ts'

const SIZES = {
  default: { width: 1400, height: 868 },
  minimum: { width: 1120, height: 640 }
}

// Each check runs in the page on the topmost panel, so each finds it itself.

function rowFaults(): string[] {
  const panel = [...document.querySelectorAll<HTMLElement>('.dialog')].at(-1)
  if (panel === undefined) throw new Error('no dialog is open')
  const style = getComputedStyle(panel)
  const box = panel.getBoundingClientRect()
  const left =
    box.left + Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.paddingLeft)
  const right =
    box.right - Number.parseFloat(style.borderRightWidth) - Number.parseFloat(style.paddingRight)
  return [...panel.querySelectorAll('.dialog-actions')].flatMap((row) => {
    const buttons = [...row.querySelectorAll('button')].filter((button) => button.offsetWidth > 0)
    const edges = buttons.map((button) => button.getBoundingClientRect())
    const outside = buttons.filter((button) => {
      const edge = button.getBoundingClientRect()
      return edge.left < left - 0.5 || edge.right > right + 0.5
    })
    const clipped = buttons.filter((button) => button.scrollWidth > button.clientWidth + 1)
    // Two sizes in one row is not a hierarchy: the fill is what marks the main button.
    const heights = [...new Set(edges.map((edge) => Math.round(edge.height)))]
    const main =
      buttons.find((button) => button.classList.contains('btn-primary')) ??
      buttons.find((button) => button.classList.contains('btn-destructive'))
    const rightmost = Math.max(...edges.map((edge) => edge.right))
    const isMainLast =
      main === undefined ||
      (buttons.at(-1) === main && main.getBoundingClientRect().right >= rightmost - 0.5)
    return [
      ...outside.map(
        (button) => `"${button.innerText.trim().slice(0, 30)}" leaves the panel's padding`
      ),
      ...clipped.map((button) => `"${button.innerText.trim().slice(0, 30)}" is clipped`),
      ...(heights.length > 1 ? [`the row's buttons are ${heights.join(' and ')}px tall`] : []),
      ...(isMainLast ? [] : [`"${main.innerText.trim().slice(0, 30)}" is not the rightmost button`])
    ]
  })
}

// A field drawn as a box around a bare input is measured by its box; the pairing
// code is typed into an invisible input laid over its cells.
function fieldFaults(): string[] {
  const panel = [...document.querySelectorAll('.dialog')].at(-1)
  if (panel === undefined) throw new Error('no dialog is open')
  const boxes = '.field-search, .tagfield, .lang-field'
  const bare =
    'input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden], .code-input)'
  return [...panel.querySelectorAll<HTMLElement>(`${bare}, select, ${boxes}`)]
    .filter((field) => field.offsetWidth > 0 && !field.parentElement?.closest(boxes))
    .flatMap((field) => {
      const height = field.getBoundingClientRect().height
      if (Math.abs(height - 30) <= 0.5) return []
      return [
        `${field.className === '' ? field.tagName : field.className} is ${String(height)}px tall`
      ]
    })
}

function headerFaults(): string[] {
  const panel = [...document.querySelectorAll('.dialog')].at(-1)
  if (panel === undefined) throw new Error('no dialog is open')
  const title = panel.querySelector(':scope > .dialog-header h3')
  const close = panel.querySelector(':scope > .dialog-header .dialog-close')
  if (!title || !close) return []
  const range = document.createRange()
  range.selectNodeContents(title)
  const textRight = Math.max(...[...range.getClientRects()].map((line) => line.right))
  const gap = close.getBoundingClientRect().left - textRight
  return gap < 12 ? [`the title runs within ${gap.toFixed(1)}px of the close ×`] : []
}

function wordingFaults(): string[] {
  const panel = [...document.querySelectorAll('.dialog')].at(-1)
  if (panel === undefined) throw new Error('no dialog is open')
  const capitals = [...panel.querySelectorAll('.field-label')].filter(
    (label) => getComputedStyle(label).textTransform === 'uppercase'
  )
  const cut = [...panel.querySelectorAll<HTMLElement>('.nav-label, .rc-name')].filter(
    (label) =>
      label.offsetWidth > 0 &&
      label.scrollWidth > label.clientWidth &&
      (label.matches('.nav-label') || label.textContent === 'Ana Petrova')
  )
  return [
    ...capitals.map((label) => `"${label.textContent.trim()}" is set in capitals`),
    ...cut.map((label) => `"${label.textContent}" is cut short`)
  ]
}

const CHECKS = [rowFaults, fieldFaults, headerFaults, wordingFaults]

async function openAlone(page: Page, opener: DialogOpener): Promise<Locator> {
  await closeEveryDialog(page)
  await expect(page.locator('.dialog')).toHaveCount(0)
  await opener.open(page)
  const panel = page.locator('.dialog').last()
  await expect(panel, opener.id).toBeVisible()
  return panel
}

async function faultsOfEveryDialog(page: Page, ids: LibraryIds): Promise<Record<string, string[]>> {
  const found: Record<string, string[]> = {}
  for (const opener of dialogOpeners(ids)) {
    await openAlone(page, opener)
    // A dialog that fetches on open (the trust list, the own key) lays out again.
    await page.waitForTimeout(250)
    const faults = (await Promise.all(CHECKS.map((check) => page.evaluate(check)))).flat()
    if (faults.length > 0) found[opener.id] = faults
  }
  return found
}

// One profile with trusted keys, a saved diff and two snippets, for the length of a test.
async function withLibrary(use: (page: Page, ids: LibraryIds) => Promise<void>): Promise<void> {
  const dir = withoutLan(freshProfileDir())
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
      const found: Record<string, string[]> = {}
      for (const [size, viewport] of Object.entries(SIZES)) {
        await page.setViewportSize(viewport)
        const faults = await faultsOfEveryDialog(page, ids)
        for (const [id, dialogFaults] of Object.entries(faults)) {
          found[`${id} @${size}`] = dialogFaults
        }
      }
      expect(found).toEqual({})
    })
  })
}

test('every dialog takes focus each time it opens', async () => {
  test.setTimeout(240_000)
  await withLibrary(async (page, ids) => {
    const unfocused: string[] = []
    const twice = dialogOpeners(ids).flatMap((opener) => [
      { opener, time: 'first' },
      { opener, time: 'second' }
    ])
    for (const { opener, time } of twice) {
      const panel = await openAlone(page, opener)
      await page.waitForTimeout(150)
      const isInside = await panel.evaluate((element) => element.contains(document.activeElement))
      if (!isInside) unfocused.push(`${opener.id} (${time})`)
    }
    expect(unfocused).toEqual([])
  })
})

test('a recipient’s name keeps its width beside its Offline status', async () => {
  await withLibrary(async (page, ids) => {
    for (const locale of ['en', 'en-XA']) {
      await inStores(page, `st('settings').setLocale(a)`, locale)
      await closeEveryDialog(page)
      await inStores(page, `st('share').shareSnippet(a)`, ids.s2)
      const ana = page.locator('.rc-name', { hasText: 'Ana Petrova' })
      await expect(page.locator('.rc-net').first()).toBeVisible()
      expect(
        await ana.evaluate((element) => element.scrollWidth - element.clientWidth),
        locale
      ).toBe(0)
    }
  })
})

const HOLDING_INPUT = new Set([
  'save-diff',
  'backup',
  'restore',
  'snippet-export',
  'snippet-import',
  'snippet-fill',
  'add-trusted-key',
  'share-key'
])

test('Escape keeps a dialog that holds what was typed into it', async () => {
  test.setTimeout(120_000)
  await withLibrary(async (page, ids) => {
    const closed: string[] = []
    for (const opener of dialogOpeners(ids).filter(({ id }) => HOLDING_INPUT.has(id))) {
      const panel = await openAlone(page, opener)
      await panel.locator('input:not([type=checkbox])').first().fill('typed')
      await page.keyboard.press('Escape')
      await page.waitForTimeout(100)
      if (!(await panel.isVisible())) closed.push(opener.id)
    }
    expect(closed).toEqual([])
  })
})
