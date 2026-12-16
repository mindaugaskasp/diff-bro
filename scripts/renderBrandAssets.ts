// Rasterize the SVG brand sources in resources/ to the binaries the packagers consume:
//
//   npm run render:brand
//
//   logo.svg              -> icon.png             (1024, macOS/Win/Linux app icon)
//   logo.svg              -> tray.png             (32, Windows notification area)
//   installer-sidebar.svg -> installerSidebar.bmp (164x314, NSIS welcome panel)
//   installer-header.svg  -> installerHeader.bmp  (150x57,  NSIS inner header)
//
// The binaries are what ships, so rerun after editing an SVG. "reading 'whenReady'"
// means ELECTRON_RUN_AS_NODE=1 is set: `env -u ELECTRON_RUN_AS_NODE npm run render:brand`.
import { BrowserWindow, app } from 'electron'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { encodeBmp } from './lib/encodeBmp.ts'

interface Job {
  readonly source: string
  readonly width: number
  readonly height: number
  readonly out: string
  readonly format: 'png' | 'bmp'
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const resource = (file: string): string => join(root, 'resources', file)
const FIRST_PAINT_MS = 450

const JOBS: readonly Job[] = [
  { source: 'logo.svg', width: 1024, height: 1024, out: 'icon.png', format: 'png' },
  // Rendered at 32 rather than shrinking the 1024 icon, which turns a monoline mark to mush.
  { source: 'logo.svg', width: 32, height: 32, out: 'tray.png', format: 'png' },
  {
    source: 'installer-sidebar.svg',
    width: 164,
    height: 314,
    out: 'installerSidebar.bmp',
    format: 'bmp'
  },
  {
    source: 'installer-header.svg',
    width: 150,
    height: 57,
    out: 'installerHeader.bmp',
    format: 'bmp'
  }
]

// Sized to the target; comments stripped because one in the XML prolog fails the loader.
function sizedSvg({ source, width, height }: Job): string {
  return readFileSync(resource(source), 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<svg\b[^>]*?)\swidth="[^"]*"/, `$1 width="${String(width)}"`)
    .replace(/(<svg\b[^>]*?)\sheight="[^"]*"/, `$1 height="${String(height)}"`)
}

async function capture(win: BrowserWindow, job: Job, svgFile: string): Promise<Buffer> {
  const { width, height } = job
  win.setContentSize(width, height)
  // A file:// URL: Chromium aborts a data: URL image document before capturePage can read it.
  await win.loadURL(pathToFileURL(svgFile).href)
  await sleep(FIRST_PAINT_MS)
  const captured = await win.webContents.capturePage({ x: 0, y: 0, width, height })
  const image =
    captured.getSize().width === width
      ? captured
      : captured.resize({ width, height, quality: 'best' })
  return job.format === 'bmp' ? encodeBmp({ bgra: image.toBitmap(), width, height }) : image.toPNG()
}

async function render(win: BrowserWindow, job: Job): Promise<void> {
  const svgFile = join(tmpdir(), `diffbro-brand-${String(process.pid)}-${job.out}.svg`)
  writeFileSync(svgFile, sizedSvg(job))
  try {
    writeFileSync(resource(job.out), await capture(win, job, svgFile))
    process.stdout.write(
      `wrote resources/${job.out} (${String(job.width)}x${String(job.height)})\n`
    )
  } finally {
    rmSync(svgFile, { force: true })
  }
}

// One reusable offscreen window: a second one in the same process fails its next load.
async function renderAll(): Promise<void> {
  const win = new BrowserWindow({
    width: 1024,
    height: 1024,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: { javascript: false, offscreen: true }
  })
  try {
    for (const job of JOBS) await render(win, job)
  } catch (failure) {
    console.error(failure)
    process.exitCode = 1
  }
  win.destroy()
  app.quit()
}

void app.whenReady().then(renderAll)
