import type { Locator, Page } from '@playwright/test'
import { docActions, expect, openNewSnippet, showPanel, test } from '../../../Support/fixtures.ts'
import { typeInEditor } from '../../../Support/monaco.ts'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// A snippet just made lands below every starred row, often scrolled away. The
// rail goes on the right, since the left carries the pin bar and the two stack.

const accentOf = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const probe = document.createElement('span')
    probe.style.color = 'var(--accent)'
    document.body.append(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  })

interface Rail {
  readonly width: string
  readonly background: string
  readonly right: string
}

const rail = (row: Locator): Promise<Rail> =>
  row.evaluate((element) => {
    const computed = getComputedStyle(element, '::after')
    return { width: computed.width, background: computed.backgroundColor, right: computed.right }
  })

async function addSnippet(page: Page, name: string): Promise<void> {
  await openNewSnippet(page)
  const editor = page.getByRole('region', { name: 'New snippet' })
  await editor.getByPlaceholder('Snippet name…').fill(name)
  await typeInEditor(editor, 'body text')
  await docActions(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor).toBeHidden()
}

const snippetRow = (page: Page, name: string): Locator =>
  page
    .locator('.sidebar-section')
    .filter({ hasText: 'Snippets' })
    .locator('.row')
    .filter({ hasText: name })

test('a newly created snippet marks itself with a soft rail and a quiet badge', async ({
  page
}) => {
  await addSnippet(page, 'E2E new row target')
  const row = snippetRow(page, 'E2E new row target')
  await expect(row).toHaveClass(/is-new/)

  const accent = await accentOf(page)

  const bar = await rail(row)
  expect(bar.width, 'the rail is a thin 2px').toBe('2px')
  expect(bar.right, 'the rail sits on the RIGHT edge — the left carries the pin bar').toBe('0px')
  expect(bar.background, 'the rail is faded, not full --accent').not.toBe(accent)

  // The badge: the word carries the identification, so hue cannot fail it.
  const badge = row.locator('.new-badge')
  await expect(badge).toBeVisible()
  const chip = await badge.evaluate((element) => {
    const computed = getComputedStyle(element)
    return {
      border: computed.borderTopColor,
      color: computed.color,
      text: element.textContent.trim()
    }
  })
  expect(chip.text.length, 'the badge says it in words').toBeGreaterThan(0)
  expect(chip.border, 'the badge stays neutral').not.toBe(accent)
  expect(chip.color, 'never on the label — it fails 4.5:1 on five themes').not.toBe(accent)
  const peak = await row.evaluate((element) => {
    const wash = element
      .getAnimations({ subtree: true })
      .find(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.pseudoElement === '::before'
      )
    if (wash === undefined) throw new Error('the row runs no wash')
    wash.pause()
    wash.currentTime = 0
    return getComputedStyle(element, '::before').backgroundColor
  })
  expect(peak, 'the wash peaks at a soft 10%').toMatch(/\/ 0\.1\)$/)
})

// The first wash was gone in 1.4s, before anyone looking elsewhere turned back; a floor, so it can be tuned.
test('the wash lingers long enough to be seen', async ({ page }) => {
  await addSnippet(page, 'E2E lingering wash')
  const row = snippetRow(page, 'E2E lingering wash')

  const wash = await row.evaluate((element) => {
    const computed = getComputedStyle(element, '::before')
    return { duration: computed.animationDuration, name: computed.animationName }
  })
  expect(wash.name, 'the row draws a wash at all').toBe('new-wash')
  expect(
    Number.parseFloat(wash.duration),
    'the wash must outlast a glance away'
  ).toBeGreaterThanOrEqual(3)
})

test('a starred new row keeps its star AND the new rail', async ({ page }) => {
  await addSnippet(page, 'E2E starred new row')
  const row = snippetRow(page, 'E2E starred new row')
  await row.hover()
  await row.locator('.star').click()

  await expect(row, 'starring is not the row being opened, so the marker stays').toHaveClass(
    /is-new/
  )
  await page.mouse.move(0, 0)
  await expect(row.locator('.star.on'), 'the star survives the new-row marker').toBeVisible()
  expect((await rail(row)).width, 'and the rail survives the star').toBe('2px')
})

test('opening the row retires the marker', async ({ page }) => {
  await addSnippet(page, 'E2E retiring row')
  const row = snippetRow(page, 'E2E retiring row')
  await expect(row).toHaveClass(/is-new/)

  await row.locator('.entry').click()
  await page.getByRole('region', { name: 'Snippet', exact: true }).waitFor()
  await page.keyboard.press('Escape')

  await expect(row).not.toHaveClass(/is-new/)
  await expect(row.locator('.new-badge')).toHaveCount(0)
})

test('hovering a new row hides the NEW badge behind its actions entirely', async ({ page }) => {
  await addSnippet(page, 'E2E new row hover')
  const row = snippetRow(page, 'E2E new row hover')
  await row.hover()
  await expect(row.locator('.rowacts')).toBeVisible()
  await expect(row.locator('.new-badge')).toBeHidden()
})
