import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, openSide, test } from '../../Support/fixtures.ts'

// Monaco's HTML worker builds symbols by unguarded recursion: an unclosed tag
// nests everything after it, and a deep enough file overflowed the stack into a
// crash-report dialog.

// Two frames per level, against a ~10k frame budget.
const DEPTH = 9000

const deeplyNestedHtml = (marker: string): string =>
  `<html><body>\n${'<div>\n'.repeat(DEPTH)}${marker}\n${'</div>\n'.repeat(DEPTH)}</body></html>\n`

test('a deeply nested HTML file compares without overflowing the worker', async ({ app, page }) => {
  const dir = mkdtempSync(join(tmpdir(), 'diffbro-deep-html-'))
  const left = join(dir, 'left.html')
  const right = join(dir, 'right.html')
  writeFileSync(left, deeplyNestedHtml('ALPHA'))
  writeFileSync(right, deeplyNestedHtml('OMEGA'))

  try {
    await openSide(app, page, 'left', left)
    await openSide(app, page, 'right', right)

    await expect(page.locator('.status-band .del')).toContainText('1 removed', { timeout: 30_000 })

    // The symbol walk starts after the model settles; give it the chance to blow up.
    await page.waitForTimeout(2000)
    await expect(page.getByRole('dialog', { name: 'Something went wrong' })).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
