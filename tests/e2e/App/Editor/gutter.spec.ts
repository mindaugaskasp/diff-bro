import type { Locator } from '@playwright/test'
import { expect, openNewSnippet, test } from '../../Support/fixtures.ts'

interface GutterShape {
  readonly inset: number
  readonly gap: number
  readonly rule: string
  readonly isSameGround: boolean
  readonly digits: string
}

const measure = (doc: Locator): Promise<GutterShape> =>
  doc.locator('.editor-area .monaco-editor').evaluate((editor) => {
    const margin = editor.querySelector('.margin')
    const number = [...editor.querySelectorAll<HTMLElement>('.line-numbers')]
      .filter((candidate) => candidate.offsetWidth)
      .at(-1)
    const lines = editor.querySelector('.view-lines')
    const background = editor.querySelector('.monaco-editor-background')
    if (!margin || !number || !lines || !background) throw new Error('the editor is not drawn')
    const range = document.createRange()
    range.selectNodeContents(number)
    const digits = range.getBoundingClientRect()
    const text = lines.getBoundingClientRect()
    const css = getComputedStyle(margin)
    return {
      inset: digits.left - editor.getBoundingClientRect().left,
      gap: text.left - digits.right,
      rule: css.boxShadow,
      isSameGround: css.backgroundColor === getComputedStyle(background).backgroundColor,
      digits: number.textContent.trim()
    }
  })

test('text stands clear of the line numbers, with no rule between them', async ({ page }) => {
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.locator('.editor').first().click()
  await page.keyboard.type('Review this diff')
  const shape = await measure(doc)
  expect(shape.gap).toBeGreaterThanOrEqual(16)
  expect(shape.rule).toBe('none')
  expect(shape.isSameGround).toBe(true)
})

test('a long file widens the gutter and keeps every digit clear of both edges', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 420 })
  await openNewSnippet(page)
  const doc = page.getByRole('region', { name: 'New snippet' })
  await doc.locator('.editor').first().click()
  await page.keyboard.insertText('\n'.repeat(1234))
  await expect(doc.locator('.editor-status')).toContainText('1235 lines')
  const shape = await measure(doc)
  expect(shape.digits).toHaveLength(4)
  expect(shape.inset).toBeGreaterThanOrEqual(4)
  expect(shape.gap).toBeGreaterThanOrEqual(12)
})
