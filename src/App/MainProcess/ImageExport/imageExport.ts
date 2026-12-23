import { BrowserWindow, type NativeImage, type Rectangle, nativeImage, screen } from 'electron'
import { writeFile } from 'node:fs/promises'
import { startImageExport } from '../../../Modules/ImageExport/index'
import { SYSTEM_CLIPBOARD } from '../Clipboard/systemClipboard'
import { pageMatcherOf } from '../Window/pageMatcherOf'
import { type CoveredWindow, freezeFrame, thawFrame } from './frozenFrame'
import { pickImageTarget } from './pickImageTarget'

// A window as the camera asks it, by the members used.
interface PhotographedWindow extends CoveredWindow {
  ['getBounds'](): Rectangle
  readonly webContents: CoveredWindow['webContents'] & {
    capturePage(area?: Rectangle): Promise<NativeImage>
  }
}

type Page = NonNullable<ReturnType<Parameters<typeof startImageExport>[0]['pageOf']>>
type Picture = ReturnType<Parameters<typeof startImageExport>[0]['pictureOf']>
type Shot = NonNullable<Awaited<ReturnType<Page['shoot']>>>
type Size = ReturnType<Page['contentSize']>

// A shot of a HiDPI window has a device-scale representation; asking for a
// scale of 1 would hand back the downscaled copy and throw the detail away.
function displayScaleFor(shown: PhotographedWindow): number {
  try {
    return screen.getDisplayNearestPoint(shown.getBounds()).scaleFactor || 1
  } catch {
    return 1
  }
}

function pageOf(shown: PhotographedWindow): Page {
  return {
    // Electron's pair, width then height, read without a branch it never takes.
    contentSize: (): Size => {
      const [width, height] = shown.getContentSize()
      return { width: Number(width), height: Number(height) }
    },
    scaleFactor: () => displayScaleFor(shown),
    shoot: async (area): Promise<Shot | null> => {
      const image = await shown.webContents.capturePage(area)
      if (image.isEmpty()) return null
      return {
        rows: (scaleFactor) => image.toBitmap({ scaleFactor }),
        png: (scaleFactor) => image.toPNG({ scaleFactor })
      }
    },
    freeze: async () => freezeFrame(shown),
    thaw: (): void => {
      thawFrame(shown)
    }
  }
}

function pictureOf(image: NativeImage, shotScale: number): Picture {
  return {
    previewUrl: (size, scaleFactor) =>
      size
        ? image.resize({ ...size, quality: 'good' }).toDataURL({})
        : image.toDataURL({ scaleFactor }),
    png: (scaleFactor) => image.toPNG({ scaleFactor }),
    copy: async () => SYSTEM_CLIPBOARD.putPng(image.toPNG({ scaleFactor: shotScale }))
  }
}

// The window's page as a camera sees it, Electron's images, the clipboard and
// the save dialog. The picture itself stays in the module, in main.
export const IMAGE_EXPORT = startImageExport({
  pageOf: (caller) => {
    const shown = BrowserWindow.getAllWindows().find(pageMatcherOf(caller))
    return shown ? pageOf(shown) : null
  },
  pictureOf: ({ rows, width, height }, scaleFactor) => {
    const bitmap = Buffer.from(rows.buffer, rows.byteOffset, rows.byteLength)
    const image = nativeImage.createFromBitmap(bitmap, { width, height, scaleFactor })
    return pictureOf(image, scaleFactor)
  },
  saveTarget: pickImageTarget,
  keepBytes: async (path, bytes) => writeFile(path, bytes)
})
