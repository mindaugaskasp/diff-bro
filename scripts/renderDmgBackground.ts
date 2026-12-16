// Rasterizes resources/dmg-background.svg to the PNGs that ship: `npm run render:dmg-bg`
// after every edit. "reading 'whenReady'" means ELECTRON_RUN_AS_NODE=1 is set.
// Electron rather than a new rasterizer (rule 2): file://, JavaScript off, no network.
import { type NativeImage, BrowserWindow, app } from 'electron'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const svg = join(root, 'resources', 'dmg-background.svg')

// The SVG's canvas, not electron-builder.yml's window size (see the SVG's header).
const WIDTH = 1600
const HEIGHT = 1000
const FIRST_PAINT_MS = 400

// A 2x offscreen window crashes the renderer, so one capture at CSS size feeds both PNGs.
async function capture(): Promise<NativeImage> {
  const win = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    show: false,
    frame: false,
    backgroundColor: '#ffffff',
    webPreferences: { javascript: false, offscreen: true }
  })
  await win.loadURL(pathToFileURL(svg).href)
  // capturePage() races the first paint on an offscreen window.
  await sleep(FIRST_PAINT_MS)
  const image = await win.webContents.capturePage({ x: 0, y: 0, width: WIDTH, height: HEIGHT })
  win.destroy()
  const size = image.getSize()
  if (size.width < WIDTH * 2) {
    process.stderr.write(
      `warning: captured ${String(size.width)}x${String(size.height)} on a non-Retina display; ` +
        `background@2x.png will be upscaled. Re-render on a Retina Mac.\n`
    )
  }
  return image
}

function outputScaled(image: NativeImage, scale: number, out: string): void {
  const target = { width: WIDTH * scale, height: HEIGHT * scale }
  const size = image.getSize()
  const isExact = size.width === target.width && size.height === target.height
  const final = isExact ? image : image.resize({ ...target, quality: 'best' })
  const got = final.getSize()
  if (got.width !== target.width || got.height !== target.height) {
    throw new Error(
      `expected ${String(target.width)}x${String(target.height)}, got ${String(got.width)}x${String(got.height)}`
    )
  }
  // Synchronous: Electron tears down with the last window and truncated an async write to 0 bytes.
  writeFileSync(out, final.toPNG())
  process.stderr.write(`Wrote ${out} (${String(got.width)}x${String(got.height)})\n`)
}

async function render(): Promise<void> {
  try {
    const image = await capture()
    outputScaled(image, 1, join(root, 'resources', 'background.png'))
    outputScaled(image, 2, join(root, 'resources', 'background@2x.png'))
    app.exit(0)
  } catch (failure) {
    const reason = failure instanceof Error ? (failure.stack ?? failure.message) : String(failure)
    process.stderr.write(`${reason}\n`)
    app.exit(1)
  }
}

void app.whenReady().then(render)
