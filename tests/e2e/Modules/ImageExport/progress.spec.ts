import type { ElectronApplication, Locator, Page } from '@playwright/test'
import { enterPasteMode, expect, test } from '../../Support/fixtures.ts'
import { type Box, boxOf } from '../../Support/boxOf.ts'
import { inStores } from '../../Support/dialogOpeners.ts'
import { afterTwoFrames } from '../../Support/frames.ts'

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
    Reflect.set(globalThis, '__asked', 0)
    const shoot: typeof capture = async (...asked) => {
      Reflect.set(globalThis, '__asked', Number(Reflect.get(globalThis, '__asked')) + 1)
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

const picturesAsked = (app: ElectronApplication): Promise<number> =>
  app.evaluate(() => Number(Reflect.get(globalThis, '__asked')))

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
    dialog.locator('.shot-status'),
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
  await expect(action(dialog, 'Export PNG…')).toBeDisabled()
  await expect(action(dialog, 'Copy image')).toBeDisabled()
  expect(await shotsTaken(app)).toBe(0)
  const waiting = await layoutOf(dialog)

  await releaseCamera(app)
  await expect(dialog.locator('.shot img')).toBeVisible()
  await expect(dialog.locator('.shot-frame > .dialog-note')).toContainText('screenshot of the diff')
  await expect(action(dialog, 'Export PNG…')).toBeEnabled()
  await expect(action(dialog, 'Copy image')).toBeEnabled()
  await expect(action(dialog, 'Copy image')).toBeFocused()
  await expect.poll(() => coversLaid(app)).toBe(0)
  expectSameLayout(await layoutOf(dialog), waiting)
})

// Counts painted frames, and notes the first with the dialog in the page and the
// first with the marker in the comparison store.
const watchFrames = (page: Page, marker: string): Promise<void> =>
  page.evaluate((text) => {
    const stores = ['__vue_app__', 'config', 'globalProperties', '$pinia', '_s'].reduce<unknown>(
      (node, key) =>
        typeof node === 'object' && node !== null ? Reflect.get(node, key) : undefined,
      document.querySelector('#app')
    )
    const comparison: unknown = stores instanceof Map ? stores.get('diff') : undefined
    if (typeof comparison !== 'object' || comparison === null) throw new Error('no comparison')
    const seen = { frames: 0, firstWithDialog: -1, firstWithSaved: -1 }
    Reflect.set(window, '__seen', seen)
    const sample = (): void => {
      const hasDialog = document.querySelector('.shot-frame') !== null
      const isSavedOpen = JSON.stringify(Reflect.get(comparison, '$state')).includes(text)
      if (hasDialog && seen.firstWithDialog < 0) seen.firstWithDialog = seen.frames
      if (isSavedOpen && seen.firstWithSaved < 0) seen.firstWithSaved = seen.frames
      seen.frames += 1
      if (seen.frames < 600) requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  }, marker)

const framesSeen = (page: Page): Promise<[withDialog: number, withSaved: number]> =>
  page.evaluate((): [number, number] => {
    const seen: unknown = Reflect.get(window, '__seen')
    const frameOf = (key: string): number => Number(Reflect.get(Object(seen), key))
    return [frameOf('firstWithDialog'), frameOf('firstWithSaved')]
  })

// Opening a saved diff blocks the page for as long as it takes to draw: a dialog set in
// the same turn is first painted with its picture.
test('from the row menu, the dialog is painted before the saved diff is opened under it', async ({
  app,
  page
}) => {
  const name = 'E2E painted first'
  await saveDiff(page, name)
  await page
    .locator('.diff-tabs')
    .getByRole('button', { name: 'New comparison', exact: true })
    .click()
  await pasteCompare(page, ['zulu', 'zulu\nyankee'])
  await holdCamera(app)
  await watchFrames(page, 'BRAVO!')

  await page.locator('li.diff', { hasText: name }).click({ button: 'right' })
  await page
    .getByRole('menu', { name: 'Row actions' })
    .getByRole('menuitem', { name: 'Export as Image…' })
    .click()
  const dialog = imageDialog(page)
  await expect(dialog.locator('.shot-frame > .dialog-note')).toHaveText(PENDING)
  await expect(page.locator('.content').getByText('BRAVO!').first()).toBeVisible()

  // Frame 0 was sampled before the click: a store that already held the marker would show here.
  const [firstWithDialog, firstWithSaved] = await framesSeen(page)
  expect(firstWithDialog).toBeGreaterThan(0)
  expect(firstWithSaved).toBeGreaterThan(firstWithDialog)
  expect(await shotsTaken(app)).toBe(0)

  await releaseCamera(app)
  await expect(dialog.locator('.shot img')).toBeVisible()
  await expect(dialog.locator('.shot img')).toHaveAttribute('alt', `Diff view of ${name}`)
  await expect.poll(() => coversLaid(app)).toBe(0)
  await expect(page.locator('.content').getByText('yankee').first()).toBeVisible()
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

// The part of the page the picture is of, by the size the dialog reports: the preview is a smaller copy.
const pictureRegion = (page: Page): Promise<Region> =>
  page.evaluate(() => {
    const content = document.querySelector('.content')?.getBoundingClientRect()
    const size = /(\d+) × (\d+)/.exec(document.querySelector('.shot-frame')?.textContent ?? '')
    if (!content || !size) throw new Error('no picture on screen')
    return {
      x: content.left,
      y: content.top,
      width: Number(size[1]) / window.devicePixelRatio,
      height: Number(size[2]) / window.devicePixelRatio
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

  expect(await likeness(page, [exported, `data:image/png;base64,${page64}`])).toBeGreaterThan(0.8)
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
  await expect.poll(() => picturesAsked(app)).toBe(1)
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

// A warning takes its room from the well: the line the eye waits on fills in where it stands.
test('a picture that comes with warnings leaves the status line where the pending line was', async ({
  app,
  page
}) => {
  const name = 'E2E warned export'
  await saveDiff(page, name)
  await holdCamera(app)
  const dialog = await exportSaved(page, name)
  const status = dialog.locator('.shot-status')
  await expect(status).toHaveText(PENDING)
  const waiting = await boxOf(status)

  await releaseCamera(app)
  await expect(dialog.locator('.shot img')).toBeVisible()
  await inStores(
    page,
    `const e = st('imageExport'); e.picture = { ...e.picture, isTruncated: true, hiddenColumns: 2 }`
  )
  await expect(dialog.locator('.dialog-note.warn')).toHaveCount(2)
  await afterTwoFrames(page)
  expectSameLayout([await boxOf(status)], [waiting])
  const warned = await boxOf(dialog.locator('.dialog-note.warn').last())
  expect(warned.y + warned.height).toBeLessThanOrEqual(waiting.y)
  await expect(dialog.locator('.dialog-note.warn').first()).toContainText('off the right edge')
  await expect(dialog.locator('.dialog-note.warn').last()).toContainText('Settings ▸ Limits')
})

// Its row is listed until the vault's clock notices; the raw write keeps the clock asleep.
test('exporting a saved diff past its expiry shows the notice and never the dialog', async ({
  page
}) => {
  const name = 'E2E expired export'
  await saveDiff(page, name)
  await inStores(
    page,
    `st('vault').entries.find((e) => e.name === a).__v_raw.expiresAt = Date.now() - 1`,
    name
  )
  await watchFrames(page, 'no such marker')

  const row = page.locator('li.diff', { hasText: name })
  await row.hover()
  await row.getByRole('button', { name: 'Export as image' }).click()
  await expect(page.locator('.notice')).toContainText('expired or could not be decrypted')
  await afterTwoFrames(page)
  await afterTwoFrames(page)
  const [firstWithDialog] = await framesSeen(page)
  expect(firstWithDialog).toBe(-1)
  await expect(imageDialog(page)).toHaveCount(0)
})
