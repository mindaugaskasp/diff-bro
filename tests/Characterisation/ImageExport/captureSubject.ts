// The one file that knows where a picture of the app's own page is taken:
// the checks on what a window asks to be photographed, the join of the
// strips of a tall picture, and the channels that shoot, keep, copy and
// save it. The suites beside it are frozen through the conversion; only
// these bindings move.
//
// Electron's window, screen, clipboard and save dialog are a script, and
// nothing is written to disk.
import { vi } from 'vitest'
import type { Bitmap as ModuleBitmap } from '../../../src/Modules/ImageExport/Domain/Bitmap'
import { captureArea } from '../../../src/Modules/ImageExport/Domain/captureArea'
import { MAX_CAPTURE_SIDE as MODULE_MAX_SIDE } from '../../../src/Modules/ImageExport/Domain/maxCaptureSide'
import { MAX_PREVIEW_HEIGHT as MODULE_MAX_PREVIEW } from '../../../src/Modules/ImageExport/Domain/maxPreviewHeight'
import { MAX_STITCH_HEIGHT as MODULE_MAX_HEIGHT } from '../../../src/Modules/ImageExport/Domain/maxStitchHeight'
import { MAX_STITCH_PIXELS as MODULE_MAX_PIXELS } from '../../../src/Modules/ImageExport/Domain/maxStitchPixels'
import { MIN_CAPTURE_SIDE as MODULE_MIN_SIDE } from '../../../src/Modules/ImageExport/Domain/minCaptureSide'
import { pngDimensions } from '../../../src/Modules/ImageExport/Domain/pngDimensions'
import { previewSize as modulePreviewSize } from '../../../src/Modules/ImageExport/Domain/previewSize'
import { safeImageName } from '../../../src/Modules/ImageExport/Domain/safeImageName'
import { stitchBitmaps } from '../../../src/Modules/ImageExport/Domain/stitchBitmaps'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, ...given: readonly unknown[]) => unknown
export interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface Size {
  readonly width: number
  readonly height: number
}

export interface Bitmap extends Size {
  readonly ['data']: Uint8Array
}

// ── the pure rules ───────────────────────────────────────────────────────────

export const MIN_CAPTURE_SIDE: number = MODULE_MIN_SIDE
export const MAX_CAPTURE_SIDE: number = MODULE_MAX_SIDE
export const MAX_PREVIEW_HEIGHT: number = MODULE_MAX_PREVIEW
export const MAX_STITCH_HEIGHT: number = MODULE_MAX_HEIGHT
export const MAX_STITCH_PIXELS: number = MODULE_MAX_PIXELS

// What a window asked to be photographed, clamped into its page; null for
// what cannot be photographed.
export const captureRect = (rect: unknown, bounds: unknown): Rect | null =>
  captureArea(rect, bounds)

// The size a PNG says it is, read from its own header.
export const pngSize = (bytes: Uint8Array | null): Size | null => pngDimensions(bytes)

// The size a preview is shown at, or null where the picture is small
// enough as it is.
export const previewSize = (size: Size, max = MODULE_MAX_PREVIEW, widest = Infinity): Size | null =>
  modulePreviewSize(size, { width: widest, height: max })

// A file name that cannot leave the folder the person picked.
export const imageName = (name: unknown): string => safeImageName(name)

const numberOf = (held: unknown): number => (typeof held === 'number' ? held : 0)

// What a window could hand in as a strip, as the module's own: anything
// that is no strip is one of no size.
function stripOf(held: unknown): ModuleBitmap {
  const { ['data']: rows, width, height } = (held ?? {}) as Record<string, unknown>
  return {
    // Not instanceof: a Buffer made under jsdom is another realm's array.
    rows: ArrayBuffer.isView(rows) ? (rows as Uint8Array) : new Uint8Array(0),
    width: numberOf(width),
    height: numberOf(height)
  }
}

// Strips joined top to bottom; null where they cannot be one picture.
export function joinedStrips(slices: unknown): Bitmap | null {
  const joined = stitchBitmaps(Array.isArray(slices) ? slices.map(stripOf) : [])
  return joined && { ['data']: joined.rows, width: joined.width, height: joined.height }
}

// ── the channels ─────────────────────────────────────────────────────────────

export interface Studio {
  hasWindow: boolean
  contentSize: [number, number]
  // What the display says its scale is; zero is a display that says none.
  scale: number
  isDisplayBroken: boolean
  // The scale a shot's rows are really made at, where the display's word
  // is not it; and the scale its PNG measures at.
  bitmapScale: number | null
  pngScale: number | null
  isShotEmpty: boolean
  // What the save dialog answers: a path, or null when closed.
  savePath: string | null
  // Each area the page was photographed at.
  readonly shots: Rect[]
  readonly copied: Kept[]
  readonly dialogs: Fields[]
  readonly written: { path: string; bytes: string }[]
  // The still frame laid over the window and lifted, in order.
  readonly covers: string[]
}

// A picture as it was kept: its size, the scale it is shown at, and the
// shot each of its strips came from, top to bottom.
interface Kept extends Size {
  readonly scaleFactor: number
  readonly strips: number[]
}

const newStudio = (): Studio => ({
  hasWindow: true,
  contentSize: [1200, 800],
  scale: 2,
  isDisplayBroken: false,
  bitmapScale: null,
  pngScale: null,
  isShotEmpty: false,
  savePath: null,
  shots: [],
  copied: [],
  dialogs: [],
  written: [],
  covers: []
})

const world: { studio: Studio; handlers: Map<string, Listener> } = {
  studio: newStudio(),
  handlers: new Map()
}

function pngHeader({ width, height }: Size): Buffer {
  const bytes = Buffer.alloc(33)
  bytes.writeUInt32BE(13, 8)
  bytes.write('IHDR', 12, 'ascii')
  bytes.writeUInt32BE(width, 16)
  bytes.writeUInt32BE(height, 20)
  return bytes
}

const scaledSize = (area: Rect, scale: number): Size => ({
  width: Math.round(area.width * scale),
  height: Math.round(area.height * scale)
})

// A shot of the page: rows filled with the number of the shot.
function shotOf(area: Rect, shot: number): object {
  const { studio } = world
  return {
    isEmpty: () => studio.isShotEmpty,
    toBitmap: ({ scaleFactor }: { scaleFactor: number }): Buffer => {
      const { width, height } = scaledSize(area, studio.bitmapScale ?? scaleFactor)
      return Buffer.alloc(width * height * 4, shot)
    },
    toPNG: ({ scaleFactor }: { scaleFactor: number }): Buffer =>
      pngHeader(scaledSize(area, studio.pngScale ?? studio.bitmapScale ?? scaleFactor))
  }
}

interface Made extends Kept {
  resize: (to: Size & { quality: string }) => Made
  ['toDataURL']: (given: { scaleFactor?: number }) => string
  toPNG: (given: { scaleFactor: number }) => Buffer
}

function pictureOf(kept: Kept, isPreview = false): Made {
  const size = `${kept.width.toString()}x${kept.height.toString()}`
  return {
    ...kept,
    resize: ({ width, height, quality }) =>
      pictureOf({ ...kept, width, height, strips: [...kept.strips] }, quality === 'good'),
    ['toDataURL']: ({ scaleFactor }) =>
      `data:image/png;${isPreview ? 'preview' : 'whole'},${size}@${(scaleFactor ?? 0).toString()}`,
    toPNG: ({ scaleFactor }) =>
      Buffer.from(`PNG ${size}@${scaleFactor.toString()} strips ${kept.strips.join(',')}`)
  }
}

function stripsOf(rows: Uint8Array, { width, height }: Size): number[] {
  const strips: number[] = []
  for (let row = 0; row < height; row += 1) {
    const shot = rows[row * width * 4] ?? 0
    if (strips.at(-1) !== shot) strips.push(shot)
  }
  return strips
}

// The clipboard takes a picture as its PNG, so what was copied is read back off it.
interface Copied {
  readonly held: Readonly<Record<string, Blob>>
}

// Called with `new`, as Electron's ClipboardItem is.
function copiedPicture(held: Copied['held']): Copied {
  return { held }
}

function keptFromPng(png = ''): Kept {
  const [, width, height, scaleFactor, strips = ''] =
    /^PNG (\d+)x(\d+)@(\d+) strips (.*)$/.exec(png) ?? []
  return {
    width: Number(width),
    height: Number(height),
    scaleFactor: Number(scaleFactor),
    strips: strips.split(',').map(Number)
  }
}

const pageWindow = {
  ['getContentSize']: (): [number, number] => world.studio.contentSize,
  isDestroyed: (): boolean => false,
  ['getBounds']: (): Rect => ({ x: 0, y: 0, width: 1200, height: 800 }),
  on: (): void => undefined,
  off: (): void => undefined,
  webContents: {
    on: (): void => undefined,
    off: (): void => undefined,
    capturePage: async (area?: Rect): Promise<object> => {
      if (!area) return Promise.resolve({ still: true })
      world.studio.shots.push(area)
      return Promise.resolve(shotOf(area, world.studio.shots.length))
    }
  },
  contentView: {
    addChildView: (view: { describe: () => string }): void => {
      world.studio.covers.push(`laid ${view.describe()}`)
    },
    removeChildView: (view: { describe: () => string }): void => {
      world.studio.covers.push(`lifted ${view.describe()}`)
    }
  }
}

class StillView {
  private image: unknown = null
  private bounds: Rect | null = null
  public setImage(image: unknown): void {
    this.image = image
  }
  public setBounds(bounds: Rect): void {
    this.bounds = bounds
  }
  public describe(): string {
    return `${JSON.stringify(this.image)} ${JSON.stringify(this.bounds)}`
  }
}

vi.mock('electron', () => ({
  ImageView: StillView,
  ['BrowserWindow']: {
    fromWebContents: (): object | null => (world.studio.hasWindow ? pageWindow : null),
    // Main now finds the asking window among those open, by its page.
    ['getAllWindows']: (): object[] => (world.studio.hasWindow ? [pageWindow] : [])
  },
  ['ClipboardItem']: copiedPicture,
  clipboard: {
    write: async ([copied]: Copied[]): Promise<void> => {
      world.studio.copied.push(keptFromPng(await copied?.held['image/png']?.text()))
    }
  },
  dialog: {
    showSaveDialog: async (_window: unknown, options: Fields): Promise<Fields> => {
      world.studio.dialogs.push(options)
      const { savePath } = world.studio
      return Promise.resolve(
        savePath === null ? { canceled: true } : { canceled: false, filePath: savePath }
      )
    }
  },
  ipcMain: {
    handle: (channel: string, listener: Listener): void => {
      world.handlers.set(channel, listener)
    }
  },
  nativeImage: {
    createFromBitmap: (rows: Uint8Array, made: Size & { scaleFactor: number }): Made =>
      pictureOf({ ...made, strips: stripsOf(rows, made) })
  },
  screen: {
    ['getDisplayNearestPoint']: (): { scaleFactor: number } => {
      if (world.studio.isDisplayBroken) throw new Error('no display')
      return { scaleFactor: world.studio.scale }
    }
  }
}))

// Writes are recorded, and nothing reaches a disk.
const files = vi.hoisted(() => ({
  writeFile: async (path: string, bytes: Buffer): Promise<void> => {
    world.studio.written.push({ path, bytes: bytes.toString() })
    return Promise.resolve()
  }
}))

vi.mock('fs/promises', () => ({ default: files, ...files }))
vi.mock('node:fs/promises', () => ({ default: files, ...files }))

// The catalogue is not this suite's: a key is answered with itself.
vi.mock('../../../src/App/MainProcess/Locale/t', () => ({ t: (key: string): string => key }))

interface Picture extends Size {
  // What the dialog shows: the whole picture, or a smaller copy of a tall
  // one.
  readonly previewUrl: string
}

interface Refused {
  readonly refusal: string
}

export interface Camera {
  readonly studio: Studio
  // One shot, finished at once: the whole picture of what fits its pane.
  capture: (rect: unknown) => Promise<Picture | Refused>
  // One strip of a tall picture; the first starts the picture afresh.
  appendSlice: (rect: unknown, isFirst?: boolean) => Promise<Refused | null>
  stitch: () => Promise<Picture | Refused>
  copy: () => Promise<Refused | null>
  save: (name: unknown) => Promise<{ path: string } | { isCancelled: true } | Refused>
  forget: () => Promise<void>
  freeze: () => Promise<Refused | null>
  thaw: () => Promise<Refused | null>
}

type Answer = { ok: true; ['value']: unknown } | { ok: false; error: string }

const refusalOf = (answer: Answer): Refused | null => (answer.ok ? null : { refusal: answer.error })

const pictureAnswer = (answer: Answer): Picture | Refused =>
  answer.ok ? (answer.value as Picture) : { refusal: answer.error }

function savedAnswer(answer: Answer): { path: string } | { isCancelled: true } | Refused {
  if (answer.ok) return answer.value as { path: string }
  return answer.error === 'cancelled' ? { isCancelled: true } : { refusal: answer.error }
}

// A fresh process: no picture taken, none kept.
export async function openCamera(given: Partial<Studio> = {}): Promise<Camera> {
  vi.resetModules()
  Object.assign(world, { studio: { ...newStudio(), ...given }, handlers: new Map() })
  const { IMAGE_EXPORT: imageExport } =
    await import('../../../src/App/MainProcess/ImageExport/imageExport')
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const host = {
    listen: (name: string, listener: Listener): void => void world.handlers.set(name, listener)
  }
  registerChannels(host, imageExport.routes, (): void => undefined)
  const ask = async (channel: string, request: object = {}): Promise<Answer> =>
    (await world.handlers.get(channel)?.({ sender: pageWindow.webContents }, request)) as Answer
  return {
    studio: world.studio,
    capture: async (rect) => pictureAnswer(await ask('image:capture', { rect })),
    appendSlice: async (rect, isFirst) =>
      refusalOf(await ask('image:appendSlice', { rect, isFirst })),
    stitch: async () => pictureAnswer(await ask('image:stitch')),
    copy: async () => refusalOf(await ask('image:copy')),
    save: async (name) => savedAnswer(await ask('image:save', { name })),
    forget: async (): Promise<void> => {
      await ask('image:forget')
    },
    freeze: async () => refusalOf(await ask('image:freeze')),
    thaw: async () => refusalOf(await ask('image:thaw'))
  }
}
