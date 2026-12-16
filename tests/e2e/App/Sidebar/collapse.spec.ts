import type { Locator, Page } from '@playwright/test'
import { rmSync } from 'node:fs'
import {
  expect,
  firstReadyPage,
  freshProfileDir,
  launchApp,
  showPanel,
  test
} from '../../Support/fixtures.ts'
import { type Box, boxOf } from '../../Support/boxOf.ts'

// Layout and persistence: jsdom has no widths to animate and no relaunch to survive.

const aside = (page: Page): Locator => page.locator('aside.saved')
const widthOf = (page: Page): Promise<number> =>
  aside(page).evaluate((element) => element.getBoundingClientRect().width)
// The handle shows on the seam it sits on (#144, Q13).
async function collapse(page: Page): Promise<void> {
  await page.locator('.usb-grip').hover()
  await page.getByRole('button', { name: 'Hide the sidebar' }).click()
}

test('collapsing gives the width back to the comparison', async ({ page }) => {
  const before = await widthOf(page)
  expect(before).toBeGreaterThan(200)

  const diffBefore = await page
    .locator('.pane')
    .evaluate((element) => element.getBoundingClientRect().width)
  await collapse(page)

  await expect.poll(() => widthOf(page)).toBeLessThan(2)
  await expect(page.getByRole('button', { name: 'Show the sidebar' })).toHaveCount(1)
  const diffAfter = await page
    .locator('.pane')
    .evaluate((element) => element.getBoundingClientRect().width)
  expect(diffAfter).toBeGreaterThan(diffBefore + 150)
})

test('the width is animated rather than cut', async ({ page }) => {
  const transition = await aside(page).evaluate((element) => {
    const computed = getComputedStyle(element)
    return { property: computed.transitionProperty, duration: computed.transitionDuration }
  })
  expect(transition.property).toContain('width')
  expect(Number.parseFloat(transition.duration)).toBeGreaterThan(0)

  // The element's own events, not a wall-clock sample: a busy machine overruns the animation.
  await aside(page).evaluate((element) => {
    const seen: string[] = []
    Reflect.set(window, 'widthTransition', seen)
    const note = (event: Event): void => {
      if (event instanceof TransitionEvent && event.propertyName === 'width') seen.push(event.type)
    }
    element.addEventListener('transitionstart', note)
    element.addEventListener('transitionend', note)
  })

  await collapse(page)
  await expect
    .poll(() => page.evaluate((): unknown => Reflect.get(window, 'widthTransition')))
    .toEqual(['transitionstart', 'transitionend'])
  expect(await widthOf(page)).toBeLessThan(2)
})

// A preference, so it has to outlive the window that set it.
test('the collapsed sidebar survives a relaunch', async () => {
  const profileDir = freshProfileDir()
  try {
    let app = await launchApp(profileDir)
    let page = await firstReadyPage(app)
    await collapse(page)
    await expect.poll(() => widthOf(page)).toBeLessThan(2)
    await app.close()

    app = await launchApp(profileDir)
    page = await firstReadyPage(app)
    await expect(page.getByRole('button', { name: 'Show the sidebar' })).toHaveCount(1)
    expect(await widthOf(page)).toBeLessThan(2)
    await app.close()
  } finally {
    rmSync(profileDir, { recursive: true, force: true })
  }
})

async function drag(page: Page, distance: number): Promise<number> {
  const grip = await boxOf(page.locator('.usb-grip'))
  const y = grip.y + grip.height / 2
  await page.mouse.move(grip.x + 3, y)
  await page.mouse.down()
  await page.mouse.move(grip.x + 3 + distance, y, { steps: 8 })
  await page.mouse.up()
  return (await boxOf(page.locator('.saved'))).width
}

// Widen only: a half-narrow list truncates every name without freeing space worth having.
test('the sidebar drags wider, stops at the cap, and comes back that way', async () => {
  const dir = freshProfileDir()
  try {
    const first = await launchApp(dir)
    const page = await firstReadyPage(first)
    const start = (await boxOf(page.locator('.saved'))).width

    expect(await drag(page, 30)).toBeGreaterThan(start)
    // Dragged back it stops where it began, never too narrow to read a name.
    expect(await drag(page, -400)).toBe(start)
    // Past the cap the pointer keeps going while the sidebar does not.
    const capped = await drag(page, 900)
    // Half again the default; the keyline on its right edge does not stretch.
    const edge = await aside(page).evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).borderRightWidth)
    )
    expect(Math.round(capped - edge)).toBe(Math.round((start - edge) * 1.5))
    await first.close()

    const second = await launchApp(dir)
    const back = await firstReadyPage(second)
    await expect(back.locator('.saved')).toBeVisible()
    expect((await boxOf(back.locator('.saved'))).width).toBe(capped)
    await second.close()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

const centreY = (box: Box): number => box.y + box.height / 2

test('the show button is centred on the collapsed sidebar, with a snippet open', async ({
  page
}) => {
  await showPanel(page, 'snippets')
  await page
    .locator('li.row', { hasText: /Example — Mermaid diagram(?!, v2)/ })
    .first()
    .click()
  await expect(page.getByRole('region', { name: 'Snippet', exact: true })).toBeVisible()
  await collapse(page)
  await expect.poll(() => widthOf(page)).toBeLessThan(2)
  const sidebar = await boxOf(aside(page))
  const pill = await boxOf(page.getByRole('button', { name: 'Show the sidebar' }))
  expect(Math.abs(centreY(pill) - centreY(sidebar))).toBeLessThan(1)
})
