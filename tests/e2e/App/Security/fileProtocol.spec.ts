import { expect, test } from '../../Support/fixtures.ts'

// A page served from file: must not read other files off disk by URL: file:
// reads go through main's file:read, which only serves paths the person chose.
test('the page cannot fetch a file it was not served from', async ({ page }) => {
  const target = process.platform === 'win32' ? 'file:///C:/Windows/win.ini' : 'file:///etc/hosts'
  const read = await page.evaluate(async (url) => {
    try {
      const answer = await fetch(url)
      return { isRead: true, text: (await answer.text()).slice(0, 40) }
    } catch (fault) {
      return { isRead: false, text: String(fault) }
    }
  }, target)
  expect(read.isRead).toBe(false)
})
