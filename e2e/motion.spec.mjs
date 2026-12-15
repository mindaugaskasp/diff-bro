import { test, expect, openSettings, saveSettings, showPanel } from './fixtures.mjs'

// The motion system (tokens.css): every duration is a token, reduced motion
// zeroes them, and what moves is opacity or transform. Only a real launch has
// computed styles and running animations to read.

const aside = (page) => page.locator('aside.saved')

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

// Painting a background every frame for four seconds was the wash's whole cost.
test('a new or moved row washes with opacity, never a painted background', async ({ page }) => {
  await probeRows(page)
  const animated = await page.evaluate(() =>
    [...document.querySelectorAll('.motion-probe')].flatMap((row) =>
      row.getAnimations({ subtree: true }).map((running) => ({
        name: running.animationName,
        properties: [
          ...new Set(
            running.effect
              .getKeyframes()
              .flatMap((frame) => Object.keys(frame))
              .filter((key) => !['offset', 'easing', 'composite', 'computedOffset'].includes(key))
          )
        ]
      }))
    )
  )
  expect(animated.map((each) => each.name)).toContain('new-wash')
  for (const { name, properties } of animated) {
    for (const property of properties) expect(['opacity', 'transform'], name).toContain(property)
  }
})

// Opacity only, so the tour and the geometry specs measure the final box at once.
test('a dialog fades in and takes focus at once', async ({ page }) => {
  await openSettings(page)
  const entering = await page.evaluate(() => {
    const panel = document.querySelector('.dialog')
    const style = getComputedStyle(panel)
    const keyframes = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .find((rule) => rule instanceof CSSKeyframesRule && rule.name === style.animationName)
    return {
      name: style.animationName,
      ms: parseFloat(style.animationDuration) * 1000,
      properties: [...(keyframes?.cssRules ?? [])].flatMap((frame) => [...frame.style]),
      isFocused: panel.contains(document.activeElement)
    }
  })
  expect(entering).toEqual({ name: 'dialog-in', ms: 120, properties: ['opacity'], isFocused: true })
})

test('a tooltip fades in', async ({ page }) => {
  await page.locator('[data-tip]:visible').first().hover()
  const bubble = page.locator('.tip-bubble')
  await expect(bubble).toBeVisible()
  const fade = await bubble.evaluate((element) => ({
    name: getComputedStyle(element).animationName,
    ms: parseFloat(getComputedStyle(element).animationDuration) * 1000
  }))
  expect(fade.name).toMatch(/^tip-in/)
  expect(fade.ms).toBe(80)
})

// The width animation is for one toggle; toggled straight back, it lagged.
test('a sidebar toggled straight back snaps rather than animating twice', async ({ page }) => {
  await page.locator('.usb-grip').hover()
  await page.getByRole('button', { name: 'Hide the sidebar' }).click()
  await expect(page.locator('.sidebar-strip')).toHaveCount(1)
  await page.evaluate(() => {
    document.querySelector('.sidebar-strip button').click()
  })
  await expect(aside(page)).not.toHaveClass(/collapsed/)
  const after = await aside(page).evaluate((element) => ({
    width: element.getBoundingClientRect().width,
    ms: getComputedStyle(element).transitionDuration
  }))
  expect(after.width).toBeGreaterThan(200)
  expect(parseFloat(after.ms)).toBe(0)
})

async function pickTheme(page, name) {
  await page.getByRole('button', { name: `Use the ${name} theme` }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', name.toLowerCase())
}

// A button's colour must change with the page, not 120ms behind it.
test('a theme switch cross-fades the page with no control lagging it', async ({ page }) => {
  await openSettings(page)
  await page.evaluate(() => {
    const button = document.querySelector('.dialog .btn:not(.btn-primary)')
    const fades = (window.themeFades = [])
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update) => {
      const fade = start(update)
      const began = performance.now()
      fades.push(fade.finished.then(() => performance.now() - began))
      return fade
    }
    window.colourAfterSwitch = new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        observer.disconnect()
        requestAnimationFrame(() => {
          const first = getComputedStyle(button).color
          setTimeout(() => {
            resolve({ first, settled: getComputedStyle(button).color })
          }, 500)
        })
      })
      observer.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    })
  })
  await pickTheme(page, 'Neon')
  const colour = await page.evaluate(() => window.colourAfterSwitch)
  expect(colour.first).toBe(colour.settled)
  const fades = await page.evaluate(() => Promise.all(window.themeFades))
  expect(fades).toHaveLength(1)
  await saveSettings(page)
})

test('reduced motion switches the theme without a cross-fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSettings(page)
  await page.evaluate(() => {
    window.themeFadeCount = 0
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update) => {
      window.themeFadeCount += 1
      return start(update)
    }
  })
  await pickTheme(page, 'Neon')
  expect(await page.evaluate(() => window.themeFadeCount)).toBe(0)
  await saveSettings(page)
})

// Counts the rain's fade washes, one per step it draws.
async function countRainSteps(page, ms) {
  return page.evaluate(async (span) => {
    const proto = CanvasRenderingContext2D.prototype
    const original = proto.fillRect
    let steps = 0
    proto.fillRect = function counted(...args) {
      if (this.canvas.classList.contains('matrix-rain')) steps += 1
      return original.apply(this, args)
    }
    await new Promise((resolve) => setTimeout(resolve, span))
    proto.fillRect = original
    return steps
  }, ms)
}

async function setDocumentHidden(page, isHidden) {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (hidden ? 'hidden' : 'visible')
    })
    document.dispatchEvent(new Event('visibilitychange'))
  }, isHidden)
}

test('the matrix rain steps at about 30 fps and only while it can be seen', async ({ page }) => {
  await openSettings(page)
  await pickTheme(page, 'Matrix')
  await saveSettings(page)
  await expect(page.locator('canvas.matrix-rain')).toBeVisible()

  const perSecond = await countRainSteps(page, 1000)
  expect(perSecond).toBeGreaterThan(15)
  expect(perSecond).toBeLessThanOrEqual(34)

  await setDocumentHidden(page, true)
  expect(await countRainSteps(page, 500)).toBe(0)
  await setDocumentHidden(page, false)
  expect(await countRainSteps(page, 500)).toBeGreaterThan(0)

  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  expect(await countRainSteps(page, 500)).toBe(0)
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  expect(await countRainSteps(page, 500)).toBeGreaterThan(0)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(100)
  expect(await countRainSteps(page, 500)).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  expect(await countRainSteps(page, 500)).toBeGreaterThan(0)
})

test('a Mermaid drag pans with the pointer, and zoom still eases', async ({ page }) => {
  await showPanel(page, 'snippets')
  const row = page.getByText('Example — Mermaid diagram', { exact: true })
  await row.hover()
  await page.getByRole('button', { name: 'View diagram' }).click()
  const stage = page.locator('.viewer-backdrop .stage')
  const moving = stage.locator('.transform')
  await expect(moving.locator('svg')).toBeVisible()
  const box = await stage.boundingBox()
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 40, y + 30)
  const drawn = await moving.evaluate((element) => ({
    computed: getComputedStyle(element).transform,
    target: (() => {
      const probe = document.createElement('div')
      probe.style.transform = element.style.transform
      element.parentElement.append(probe)
      const value = getComputedStyle(probe).transform
      probe.remove()
      return value
    })()
  }))
  expect(drawn.computed).toBe(drawn.target)
  await expect(moving).toHaveClass(/panning/)
  await page.mouse.up()
  await expect(moving).not.toHaveClass(/panning/)
  const zoomEase = await moving.evaluate((element) => getComputedStyle(element).transitionDuration)
  expect(parseFloat(zoomEase)).toBeGreaterThan(0)
})
