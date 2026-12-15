import { test, expect, showPanel, openNewSnippet } from './fixtures.mjs'

test.beforeEach(async ({ page }) => {
  await showPanel(page, 'snippets')
})

// The seeded first-run snippet is a Mermaid diagram. Two real-launch behaviors
// ride on it: the sidebar row opens the diagram in the resizable viewer, and the
// snippet editor shows a live preview. Both decrypt the snippet (vault:decrypt)
// and run Mermaid, which produces an <svg> — jsdom can't render one (no layout,
// no getBBox), so this is the only place the "diagram actually painted" question
// gets a real answer. A past bug shipped an invisible diagram in this very
// viewer; these assertions keep it visible.
test('a Mermaid snippet opens a rendered SVG in the diagram viewer', async ({ page }) => {
  const row = page.getByText('Example — Mermaid diagram', { exact: true })
  await expect(row).toBeVisible() // the seeded example

  // Row actions reveal on hover; hover the name, then open the viewer.
  await row.hover()
  await page.getByRole('button', { name: 'View diagram' }).click()

  const viewer = page.locator('.viewer-backdrop')
  await expect(viewer).toBeVisible()
  // Scope to the diagram host — the viewer's toolbar buttons are AppIcon <svg>s too.
  await expect(viewer.locator('.mermaid-diagram svg').first()).toBeVisible()

  // Escape closes it (the viewer's own key handler, not a DialogShell).
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
})

test('editing a Mermaid snippet shows a live diagram preview', async ({ page }) => {
  await page
    .locator('aside.saved')
    .getByText('Example — Mermaid diagram', { exact: true })
    .first()
    .click()

  // Existing snippets open read-only ("Snippet"); the preview renders here too.
  const editor = page.getByRole('region', { name: 'Snippet', exact: true })
  await expect(editor).toBeVisible()
  // The Mermaid-only preview pane renders the decrypted content as an SVG.
  // 'Diagram preview' is exact — the Monaco content also contains the words
  // "Live diagram preview", and the Expand button carries an AppIcon <svg>.
  await expect(editor.getByText('Diagram preview', { exact: true })).toBeVisible()
  await expect(editor.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()
})

test('dragging the preview up makes the diagram bigger', async ({ page }) => {
  await page
    .locator('aside.saved')
    .getByText('Example — Mermaid diagram', { exact: true })
    .first()
    .click()
  const preview = page.locator('.snippet-doc:visible .mmd-preview')
  const svg = preview.locator('.mermaid-diagram svg').first()
  await expect(svg).toBeVisible()
  const bodyHeight = () => preview.locator('.mmd-preview-body').evaluate((el) => el.offsetHeight)
  const svgHeight = async () => (await svg.boundingBox()).height
  const before = { body: await bodyHeight(), svg: await svgHeight() }

  const grip = preview.getByRole('separator', { name: 'Drag to resize the preview' })
  const box = await grip.boundingBox()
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
  await page
    .locator('aside.saved')
    .getByText('Example — Mermaid diagram', { exact: true })
    .first()
    .click()
  const doc = page.locator('.snippet-doc:visible')
  await expect(doc.locator('.mmd-preview .mermaid-diagram svg').first()).toBeVisible()

  const probe = await doc.evaluate((root) => {
    const groundAt = (x, y) => {
      for (let el = document.elementFromPoint(x, y); el; el = el.parentElement) {
        const bg = getComputedStyle(el).backgroundColor
        if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg
      }
      return ''
    }
    const head = root.querySelector('.mmd-preview-head')
    const card = head.parentElement.getBoundingClientRect()
    const below = head.getBoundingClientRect().bottom
    return {
      ground: getComputedStyle(root.querySelector('.doc-head')).backgroundColor,
      above: groundAt(card.left + 20, card.top - 4),
      beside: groundAt(card.left - 4, card.top + card.height / 2),
      underHead: groundAt(card.left + 10, below + 2),
      shadow: getComputedStyle(head.parentElement).boxShadow
    }
  })
  expect(probe.above).toBe(probe.ground)
  expect(probe.beside).toBe(probe.ground)
  expect(probe.underHead).toBe(probe.ground)
  expect(probe.shadow).not.toBe('none')
})

test('the preview zooms on the wheel and pans on a drag', async ({ page }) => {
  await page
    .locator('aside.saved')
    .getByText('Example — Mermaid diagram', { exact: true })
    .first()
    .click()
  const preview = page.locator('.snippet-doc:visible .mmd-preview')
  await expect(preview.locator('.mermaid-diagram svg').first()).toBeVisible()
  const stage = preview.locator('.mmd-preview-body')
  const transform = () => preview.locator('.transform').evaluate((el) => el.style.transform)
  const box = await stage.boundingBox()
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
  await page.getByRole('region', { name: 'New snippet' }).locator('.editor').click()
  await page.keyboard.insertText('flowchart T')
  await expect(page.locator('.mmd-preview .err')).toContainText('Lexical error')
  await expect(page.getByRole('dialog', { name: 'Something went wrong' })).toHaveCount(0)
})
