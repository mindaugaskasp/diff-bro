import { expect, showPanel, test } from '../../../Support/fixtures.ts'

// A header on its list's ground with nothing between read as part of the content.
for (const panel of ['diffs', 'snippets']) {
  test(`the ${panel} panel header is ruled off from its list`, async ({ page }) => {
    await showPanel(page, panel)
    const head = page.locator('.section-head:visible').first()
    await expect(head).toBeVisible()
    const rule = await head.evaluate((element) => {
      const computed = getComputedStyle(element)
      const probe = document.createElement('span')
      probe.style.color = 'var(--border)'
      document.body.append(probe)
      const border = getComputedStyle(probe).color
      probe.remove()
      return {
        width: computed.borderBottomWidth,
        style: computed.borderBottomStyle,
        color: computed.borderBottomColor,
        border
      }
    })
    expect(rule.width).toBe('1px')
    expect(rule.style).toBe('solid')
    expect(rule.color).toBe(rule.border)
  })
}
