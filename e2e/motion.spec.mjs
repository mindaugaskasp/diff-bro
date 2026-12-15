import { test, expect, openSettings } from './fixtures.mjs'

// The motion system (tokens.css): every duration is a token, reduced motion
// zeroes them, and what moves is opacity or transform. Only a real launch has
// computed styles and running animations to read.

// A probe row in the shared row classes, mounted outside any component.
async function probeRows(page) {
  await page.evaluate(() => {
    for (const name of ['is-new', 'is-moved']) {
      const row = document.createElement('div')
      row.className = `motion-probe ${name}`
      row.textContent = name
      document.body.append(row)
    }
  })
}

const durationsOf = (page) =>
  page.evaluate(() => {
    const style = (selector, pseudo) => {
      const element = document.querySelector(selector)
      return element ? getComputedStyle(element, pseudo) : null
    }
    return {
      btn: style('.btn').transitionDuration,
      sidebar: style('aside.saved').transitionDuration,
      newRow: style('.motion-probe.is-new').animationDuration,
      newRail: style('.motion-probe.is-new', '::after').animationDuration,
      movedWash: style('.motion-probe.is-moved', '::before').animationDuration,
      dialog: style('.dialog')?.animationDuration ?? null
    }
  })

const allZero = (list) => list.split(',').every((each) => parseFloat(each) === 0)

test('reduced motion takes every duration to zero', async ({ page }) => {
  await probeRows(page)
  await openSettings(page)
  const moving = await durationsOf(page)
  expect(allZero(moving.btn)).toBe(false)
  expect(allZero(moving.movedWash)).toBe(false)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const still = await durationsOf(page)
  for (const [name, list] of Object.entries(still)) {
    expect.soft(allZero(list), `${name}: ${list}`).toBe(true)
  }
})
