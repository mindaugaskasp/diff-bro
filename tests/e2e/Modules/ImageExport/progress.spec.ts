import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { enterPasteMode, expect, test } from '../../Support/fixtures.ts'
import { type Box, boxOf } from '../../Support/boxOf.ts'

// Only a real launch has a compositor to photograph, a native still frame and a
// dialog laid out over the region being taken.

const PENDING = 'Taking the picture…'
const SHORT = ['alpha\nbravo\ncharlie', 'alpha\nBRAVO!\ncharlie'] as const
const lines = (count: number, line: (index: number) => string): string =>
  Array.from({ length: count }, (_unused, index) => line(index)).join('\n')
const TALL = [
  lines(400, (index) => `${String(index)} INFO request ok`),
  lines(400, (index) => `${String(index)} ${index % 11 === 0 ? 'ERROR 502' : 'INFO request ok'}`)
] as const

async function pasteCompare(page: Page, [left, right]: readonly [string, string]): Promise<void> {
  await enterPasteMode(page)
  await page.getByPlaceholder('Paste or type the original text').fill(left)
  await page.getByPlaceholder('Paste or type the changed text').fill(right)
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.locator('.diff-container')).toBeVisible()
}

async function saveDiff(page: Page, name: string): Promise<void> {
  await pasteCompare(page, SHORT)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save diff' })
  await dialog.getByLabel('Name', { exact: true }).fill(name)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.locator('li.diff', { hasText: name })).toBeVisible()
}

// Main's camera waits at its first look at the page, the still frame, until released.
async function holdCamera(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    const [shown] = BrowserWindow.getAllWindows()
    if (!shown) throw new Error('no window is open')
    const contents = shown.webContents
    const capture = contents.capturePage.bind(contents)
    const gate = new Promise<void>((resolve) => {
      Reflect.set(globalThis, '__releaseCamera', resolve)
    })
    Reflect.set(globalThis, '__shots', 0)
    const shoot: typeof capture = async (...asked) => {
      await gate
      const shots = Number(Reflect.get(globalThis, '__shots'))
      Reflect.set(globalThis, '__shots', asked[0] ? shots + 1 : shots)
      return capture(...asked)
    }
    Object.assign(contents, { capturePage: shoot })
  })
}

const releaseCamera = (app: ElectronApplication): Promise<void> =>
  app.evaluate(() => {
    const release: unknown = Reflect.get(globalThis, '__releaseCamera')
    if (typeof release === 'function') Reflect.apply(release, undefined, [])
  })

const shotsTaken = (app: ElectronApplication): Promise<number> =>
  app.evaluate(() => Number(Reflect.get(globalThis, '__shots')))

const coversLaid = (app: ElectronApplication): Promise<number | undefined> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.contentView.children.length)

const imageDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Export as image' })

async function exportSaved(page: Page, name: string): Promise<Locator> {
  const row = page.locator('li.diff', { hasText: name })
  await row.hover()
  await row.getByRole('button', { name: 'Export as image' }).click()
  return imageDialog(page)
}

const action = (dialog: Locator, name: string): Locator =>
  dialog.locator('.dialog-actions').getByRole('button', { name })

// The sheet, its well, its size line, its action row and each action.
async function layoutOf(dialog: Locator): Promise<Box[]> {
  const parts = [
    dialog,
    dialog.locator('.shot'),
    dialog.locator('.shot-frame > .dialog-note').first(),
    dialog.locator('.dialog-actions'),
    ...[0, 1, 2].map((place) => dialog.locator('.dialog-actions button').nth(place))
  ]
  return Promise.all(parts.map((part) => boxOf(part)))
}

function expectSameLayout(after: readonly Box[], before: readonly Box[]): void {
  expect(after.length).toBe(before.length)
  for (const [place, box] of after.entries()) {
    const was = before[place]
    if (was === undefined) throw new Error('a part of the dialog is missing')
    for (const side of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(box[side] - was[side]), `part ${String(place)}, ${side}`).toBeLessThanOrEqual(
        0.5
      )
    }
  }
}

test('the dialog opens before its picture exists, and fills in without moving', async ({
  app,
  page
}) => {
  const name = 'E2E pending export'
  await saveDiff(page, name)
  await holdCamera(app)

  const dialog = await exportSaved(page, name)
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.shot-frame > .dialog-note')).toHaveText(PENDING)
  await expect(dialog.locator('.shot img')).toHaveCount(0)
  await expect(action(dialog, 'Close')).toBeEnabled()
  await expect(action(dialog, 'Save PNG…')).toBeDisabled()
  await expect(action(dialog, 'Copy image')).toBeDisabled()
  expect(await shotsTaken(app)).toBe(0)
  const waiting = await layoutOf(dialog)

  await releaseCamera(app)
  await expect(dialog.locator('.shot img')).toBeVisible()
  await expect(dialog.locator('.shot-frame > .dialog-note')).toContainText('screenshot of the diff')
  await expect(action(dialog, 'Save PNG…')).toBeEnabled()
  await expect(action(dialog, 'Copy image')).toBeEnabled()
  await expect(action(dialog, 'Copy image')).toBeFocused()
  await expect.poll(() => coversLaid(app)).toBe(0)
  expectSameLayout(await layoutOf(dialog), waiting)
})

test('a short picture and a tall one sit in the same dialog', async ({ page }) => {
  await pasteCompare(page, SHORT)
  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  const dialog = imageDialog(page)
  await expect(dialog.locator('.shot img')).toBeVisible()
  const short = await layoutOf(dialog)
  await action(dialog, 'Close').click()
  await expect(dialog).toHaveCount(0)

  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
  await pasteCompare(page, TALL)
  await page.getByRole('button', { name: 'Capture', exact: true }).click()
  await expect(dialog.locator('.shot img')).toBeVisible()
  expectSameLayout(await layoutOf(dialog), short)

  // A tall picture scrolls inside its well; the sheet does not grow to hold it.
  const overflow = await dialog
    .locator('.shot')
    .evaluate((well) => well.scrollHeight - well.clientHeight)
  expect(overflow).toBeGreaterThan(0)
})

interface Region {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

// The part of the page the picture is of, by the picture's own size.
const pictureRegion = (page: Page): Promise<Region> =>
  page.evaluate(() => {
    const content = document.querySelector('.content')?.getBoundingClientRect()
    const preview = document.querySelector('.shot img')
    if (!content || !(preview instanceof HTMLImageElement)) throw new Error('no picture on screen')
    return {
      x: content.left,
      y: content.top,
      width: preview.naturalWidth / window.devicePixelRatio,
      height: preview.naturalHeight / window.devicePixelRatio
    }
  })

// The share of a grid of points at which two pictures are the same colour, near enough.
const likeness = (page: Page, urls: readonly [string, string]): Promise<number> =>
  page.evaluate(async ([first, second]) => {
    const places = Array.from({ length: 24 * 8 }, (_unused, place) => place)
    const sampleColours = async (source: string): Promise<number[][]> => {
      const image = new Image()
      image.src = source
      await image.decode()
      const canvas = document.createElement('canvas')
      const [width, height] = [image.naturalWidth, image.naturalHeight]
      Object.assign(canvas, { width, height })
      const context = canvas.getContext('2d')
      if (!context) throw new Error('no canvas to read a picture on')
      context.drawImage(image, 0, 0)
      return places.map((place) => {
        const across = Math.floor((((place % 24) + 0.5) / 24) * width)
        const down = Math.floor(((Math.floor(place / 24) + 0.5) / 8) * height)
        return Array.from(context.getImageData(across, down, 1, 1).data.slice(0, 3))
      })
    }
    const [one, other] = [await sampleColours(first), await sampleColours(second)]
    const isAlike = (place: number): boolean =>
      [0, 1, 2].every(
        (channel) => Math.abs(Number(one[place]?.[channel]) - Number(other[place]?.[channel])) <= 24
      )
    return places.filter(isAlike).length / places.length
  }, urls)

// The dialog and its scrim lie over the very region photographed.
test('the dialog is not in its own picture', async ({ app, page }) => {
  const name = 'E2E clean picture'
  await saveDiff(page, name)
  const dialog = await exportSaved(page, name)
  await expect(dialog.locator('.shot img')).toBeVisible()
  const exported = (await dialog.locator('.shot img').getAttribute('src')) ?? ''
  const region = await pictureRegion(page)

  await action(dialog, 'Close').click()
  await expect(dialog).toHaveCount(0)
  await expect.poll(() => coversLaid(app)).toBe(0)
  await page.mouse.move(0, 0)
  // The page as the camera is meant to see it: no caret, no notice, no dialog.
  await page.evaluate(() => document.querySelector('.content')?.classList.add('capturing'))
  const page64 = (await page.screenshot({ clip: region })).toString('base64')
  await page.evaluate(() => document.querySelector('.content')?.classList.remove('capturing'))

  expect(await likeness(page, [exported, `data:image/png;base64,${page64}`])).toBeGreaterThan(0.9)
})

test('Close while the picture is taken leaves no dialog, no picture and no notice', async ({
  app,
  page
}) => {
  const name = 'E2E cancelled export'
  await saveDiff(page, name)
  await holdCamera(app)

  const dialog = await exportSaved(page, name)
  await expect(dialog.locator('.shot-frame > .dialog-note')).toHaveText(PENDING)
  await action(dialog, 'Close').click()
  await expect(dialog).toHaveCount(0)

  await releaseCamera(app)
  await expect.poll(() => shotsTaken(app)).toBe(1)
  await expect.poll(() => coversLaid(app)).toBe(0)
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.notice')).toHaveCount(0)
  const answer = await page.evaluate(() => window.api.copyImage({}))
  expect(answer).toEqual({ ok: false, error: 'nothing-captured' })
})
