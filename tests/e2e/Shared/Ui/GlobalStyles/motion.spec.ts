import type { Locator, Page } from '@playwright/test'
import { expect, openSettings, saveSettings, showPanel, test } from '../../../Support/fixtures.ts'
import { boxOf } from '../../../Support/boxOf.ts'

// The motion system (tokens.css): every duration is a token, reduced motion
// zeroes them, and what moves is opacity or transform.

const aside = (page: Page): Locator => page.locator('aside.saved')

const fieldOf = (source: unknown, name: string): unknown =>
  typeof source === 'object' && source !== null ? Reflect.get(source, name) : undefined

// A probe row in the shared row classes, mounted outside any component.
async function probeRows(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const name of ['is-new', 'is-moved']) {
      const row = document.createElement('div')
      row.className = `motion-probe ${name}`
      row.textContent = name
      document.body.append(row)
    }
  })
}

type Durations = Readonly<{
  btn: string
  sidebar: string
  newRow: string
  newRail: string
  movedWash: string
  dialog: string | null
}>

const durationsOf = (page: Page): Promise<Durations> =>
  page.evaluate(() => {
    const button = document.querySelector('.btn')
    const sidebar = document.querySelector('aside.saved')
    const newRow = document.querySelector('.motion-probe.is-new')
    const movedRow = document.querySelector('.motion-probe.is-moved')
    const dialog = document.querySelector('.dialog')
    if (!button || !sidebar || !newRow || !movedRow) throw new Error('a motion probe is missing')
    return {
      btn: getComputedStyle(button).transitionDuration,
      sidebar: getComputedStyle(sidebar).transitionDuration,
      newRow: getComputedStyle(newRow).animationDuration,
      newRail: getComputedStyle(newRow, '::after').animationDuration,
      movedWash: getComputedStyle(movedRow, '::before').animationDuration,
      dialog: dialog ? getComputedStyle(dialog).animationDuration : null
    }
  })

const isAllZero = (durations: string): boolean =>
  durations.split(',').every((each) => Number.parseFloat(each) === 0)

test('reduced motion takes every duration to zero', async ({ page }) => {
  await probeRows(page)
  await openSettings(page)
  const moving = await durationsOf(page)
  expect(isAllZero(moving.btn)).toBe(false)
  expect(isAllZero(moving.movedWash)).toBe(false)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const still = await durationsOf(page)
  for (const [name, durations] of Object.entries<string | null>(still)) {
    expect.soft(isAllZero(durations ?? ''), `${name}: ${String(durations)}`).toBe(true)
  }
})

// Painting a background every frame for four seconds was the wash's whole cost.
test('a new or moved row washes with opacity, never a painted background', async ({ page }) => {
  await probeRows(page)
  const animated = await page.evaluate(() =>
    [...document.querySelectorAll('.motion-probe')].flatMap((row) =>
      row.getAnimations({ subtree: true }).map((running) => ({
        name: running instanceof CSSAnimation ? running.animationName : '',
        properties: [
          ...new Set(
            (running.effect instanceof KeyframeEffect ? running.effect.getKeyframes() : [])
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
    if (panel === null) throw new Error('no dialog is open')
    const style = getComputedStyle(panel)
    const keyframes = [...document.styleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .find(
        (rule): rule is CSSKeyframesRule =>
          rule instanceof CSSKeyframesRule && rule.name === style.animationName
      )
    return {
      name: style.animationName,
      ms: Number.parseFloat(style.animationDuration) * 1000,
      properties: [...(keyframes?.cssRules ?? [])].flatMap((frame) =>
        frame instanceof CSSKeyframeRule ? [...frame.style] : []
      ),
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
    ms: Number.parseFloat(getComputedStyle(element).animationDuration) * 1000
  }))
  expect(fade.name).toMatch(/^tip-in/)
  expect(fade.ms).toBe(80)
})

// The width animation is for one toggle; toggled straight back, it lagged.
test('a sidebar toggled straight back snaps rather than animating twice', async ({ page }) => {
  await page.locator('.usb-grip').hover()
  // Both presses in the page: a round trip per press outran the repeat window on a slow runner.
  await page.evaluate(async () => {
    const hide = document.querySelector<HTMLElement>('button[aria-label="Hide the sidebar"]')
    if (hide === null) throw new Error('no Hide button')
    hide.click()
    for (let frame = 0; frame < 10; frame += 1) {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
      const show = document.querySelector<HTMLElement>('button[aria-label="Show the sidebar"]')
      if (show !== null) {
        show.click()
        return
      }
    }
    throw new Error('no Show button')
  })
  await expect(aside(page)).not.toHaveClass(/collapsed/)
  const after = await aside(page).evaluate((element) => ({
    width: element.getBoundingClientRect().width,
    ms: getComputedStyle(element).transitionDuration
  }))
  expect(after.width).toBeGreaterThan(200)
  expect(Number.parseFloat(after.ms)).toBe(0)
})

async function pickTheme(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: `Use the ${name} theme` }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', name.toLowerCase())
}

// A button's colour must change with the page, not 120ms behind it.
test('a theme switch cross-fades the page with no control lagging it', async ({ page }) => {
  await openSettings(page)
  await page.evaluate(() => {
    const button = document.querySelector('.dialog .btn:not(.btn-primary)')
    if (button === null) throw new Error('the dialog has no plain button')
    const fades: Promise<number>[] = []
    Reflect.set(window, 'themeFades', fades)
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update): ViewTransition => {
      const fade = start(update)
      const began = performance.now()
      fades.push(fade.finished.then(() => performance.now() - began))
      return fade
    }
    const colourAfterSwitch = new Promise((resolve) => {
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
    Reflect.set(window, 'colourAfterSwitch', colourAfterSwitch)
  })
  await pickTheme(page, 'Neon')
  const colour = await page.evaluate(async (): Promise<unknown> =>
    Promise.resolve(Reflect.get(window, 'colourAfterSwitch'))
  )
  expect(fieldOf(colour, 'first')).toBe(fieldOf(colour, 'settled'))
  const fades = await page.evaluate(async (): Promise<unknown[]> => {
    const pending: unknown = Reflect.get(window, 'themeFades')
    if (!Array.isArray(pending)) throw new Error('no theme fades were recorded')
    return Promise.all(pending)
  })
  expect(fades).toHaveLength(1)
  await saveSettings(page)
})

test('reduced motion switches the theme without a cross-fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openSettings(page)
  await page.evaluate(() => {
    Reflect.set(window, 'themeFadeCount', 0)
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update): ViewTransition => {
      Reflect.set(window, 'themeFadeCount', Number(Reflect.get(window, 'themeFadeCount')) + 1)
      return start(update)
    }
  })
  await pickTheme(page, 'Neon')
  expect(await page.evaluate((): unknown => Reflect.get(window, 'themeFadeCount'))).toBe(0)
  await saveSettings(page)
})

// Counts the rain's fade washes, one per step it draws.
async function countRainSteps(page: Page, millis: number): Promise<number> {
  return page.evaluate(async (span) => {
    const proto = CanvasRenderingContext2D.prototype
    const original = Object.getOwnPropertyDescriptor(proto, 'fillRect')
    const fillRect: unknown = original?.value
    if (original === undefined || typeof fillRect !== 'function') {
      throw new Error('the canvas has no fillRect')
    }
    let steps = 0
    Object.defineProperty(proto, 'fillRect', {
      ...original,
      value: function counted(this: CanvasRenderingContext2D, ...args: unknown[]): unknown {
        if (this.canvas.classList.contains('matrix-rain')) steps += 1
        return Reflect.apply(fillRect, this, args)
      }
    })
    await new Promise((resolve) => setTimeout(resolve, span))
    Object.defineProperty(proto, 'fillRect', original)
    return steps
  }, millis)
}

async function setDocumentHidden(page: Page, isHidden: boolean): Promise<void> {
  await page.evaluate((isNowHidden) => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (isNowHidden ? 'hidden' : 'visible')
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
  const box = await boxOf(stage)
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 40, y + 30)
  const drawn = await moving.evaluate((element) => {
    const probe = document.createElement('div')
    probe.style.transform = element.style.transform
    if (element.parentElement === null) throw new Error('the stage has no parent')
    element.parentElement.append(probe)
    const target = getComputedStyle(probe).transform
    probe.remove()
    return { computed: getComputedStyle(element).transform, target }
  })
  expect(drawn.computed).toBe(drawn.target)
  await expect(moving).toHaveClass(/panning/)
  await page.mouse.up()
  await expect(moving).not.toHaveClass(/panning/)
  const zoomEase = await moving.evaluate((element) => getComputedStyle(element).transitionDuration)
  expect(Number.parseFloat(zoomEase)).toBeGreaterThan(0)
})
