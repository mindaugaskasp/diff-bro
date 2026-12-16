import type { Page } from '@playwright/test'
import { expect, openNewSnippet, showPanel, test } from '../../Support/fixtures.ts'
import { boxOf } from '../../Support/boxOf.ts'
import { insertInEditor } from '../../Support/monaco.ts'

async function openExample(page: Page): Promise<void> {
  await page
    .locator('aside.saved')
    .getByText('Example — Mermaid diagram', { exact: true })
    .first()
    .click()
}

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// jsdom renders no SVG, and a past bug shipped an invisible diagram in this very viewer.
test('a Mermaid snippet opens a rendered SVG in the diagram viewer', async ({ page }) => {
  const row = page.getByText('Example — Mermaid diagram', { exact: true })
  await expect(row).toBeVisible()

  await row.hover()
  await page.getByRole('button', { name: 'View diagram' }).click()

  const viewer = page.locator('.viewer-backdrop')
  await expect(viewer).toBeVisible()
  // Scoped to the diagram host: the toolbar's icons are <svg>s too.
  await expect(viewer.locator('.mermaid-diagram svg').first()).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
})

test('editing a Mermaid snippet shows a live diagram preview', async ({ page }) => {
  await openExample(page)

  const editor = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(editor).toBeVisible()
  // Exact: the example's own text says "Live diagram preview".
  await expect(editor.getByText('Diagram preview', { exact: true })).toBeVisible()
  await expect(editor.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()
})

test('dragging the preview up makes the diagram bigger', async ({ page }) => {
  await openExample(page)
  const preview = page.locator('.snippet-doc:visible .mmd-preview')
  const svg = preview.locator('.mermaid-diagram svg').first()
  await expect(svg).toBeVisible()
  const bodyHeight = (): Promise<number> =>
    preview.locator('.mmd-preview-body').evaluate((body) => {
      if (!(body instanceof HTMLElement)) throw new Error('the preview body is not HTML')
      return body.offsetHeight
    })
  const svgHeight = async (): Promise<number> => (await boxOf(svg)).height
  const before = { body: await bodyHeight(), svg: await svgHeight() }

  const grip = preview.getByRole('separator', { name: 'Drag to resize the preview' })
  const box = await boxOf(grip)
  const x = box.x + box.width / 2
  const y = Math.round(box.y + box.height / 2)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y - 150, { steps: 5 })
  await page.mouse.up()

  await expect.poll(bodyHeight).toBe(before.body + 150)
  await expect.poll(svgHeight).toBeGreaterThan(before.svg)
})

test('the preview floats on the snippet ground, with no panel strip around it', async ({
  page
}) => {
  await openExample(page)
  const doc = page.locator('.snippet-doc:visible')
  await expect(doc.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()

  const probe = await doc.evaluate((root) => {
    const groundAt = (x: number, y: number): string => {
      for (let node = root.ownerDocument.elementFromPoint(x, y); node; node = node.parentElement) {
        const background = getComputedStyle(node).backgroundColor
        if (background !== 'rgba(0, 0, 0, 0)' && background !== 'transparent') return background
      }
      return ''
    }
    const head = root.querySelector('.mmd-preview-head')
    const cardElement = head?.parentElement
    const docHead = root.querySelector('.doc-head')
    if (!head || !cardElement || !docHead) throw new Error('the preview has no head')
    const card = cardElement.getBoundingClientRect()
    const below = head.getBoundingClientRect().bottom
    return {
      ground: getComputedStyle(docHead).backgroundColor,
      above: groundAt(card.left + 20, card.top - 4),
      beside: groundAt(card.left - 4, card.top + card.height / 2),
      underHead: groundAt(card.left + 10, below + 2),
      shadow: getComputedStyle(cardElement).boxShadow
    }
  })
  expect(probe.above).toBe(probe.ground)
  expect(probe.beside).toBe(probe.ground)
  expect(probe.underHead).toBe(probe.ground)
  expect(probe.shadow).not.toBe('none')
})

test('the preview zooms on the wheel and pans on a drag', async ({ page }) => {
  await openExample(page)
  const preview = page.locator('.snippet-doc:visible .mmd-preview')
  await expect(preview.locator('.mermaid-diagram svg').first()).toBeVisible()
  const stage = preview.locator('.mmd-preview-body')
  const transform = (): Promise<string> =>
    preview.locator('.transform').evaluate((transformed) => {
      if (!(transformed instanceof HTMLElement)) throw new Error('the transform is not HTML')
      return transformed.style.transform
    })
  const box = await boxOf(stage)
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2

  await page.mouse.move(x, y)
  await page.mouse.wheel(0, -200)
  await expect.poll(transform).not.toContain('scale(1)')

  await page.mouse.down()
  await page.mouse.move(x + 60, y + 30, { steps: 5 })
  await page.mouse.up()
  await expect.poll(transform).toContain('translate(60px, 30px)')

  await preview.getByRole('button', { name: /^\d+%$/ }).click()
  await expect.poll(transform).toBe('translate(0px, 0px) scale(calc(1 * var(--diff-zoom, 1)))')
})

test('an invalid diagram shows its error in the preview, not the error dialog', async ({
  page
}) => {
  await openNewSnippet(page)
  await insertInEditor(page.getByRole('region', { name: 'New snippet' }), 'flowchart T')
  await expect(page.locator('.mmd-preview .err')).toContainText('Lexical error')
  await expect(page.getByRole('dialog', { name: 'Something went wrong' })).toHaveCount(0)
})
