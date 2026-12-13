// What the ImageExport module (src/Modules/ImageExport) is lent: the window's
// page as a camera sees it, Electron's images, the clipboard and the save
// dialog. The picture itself stays in the module, in main.
import { BrowserWindow, clipboard, dialog, nativeImage, screen } from 'electron'
import { writeFile } from 'fs/promises'
import { startImageExport } from '../Modules/ImageExport/index'
import { t } from '../App/Main/t'

// A shot of a HiDPI window has a device-scale representation; asking for a
// scale of 1 would hand back the downscaled copy and throw the detail away.
function displayScaleFor(win) {
  try {
    return screen.getDisplayNearestPoint(win.getBounds()).scaleFactor || 1
  } catch {
    return 1
  }
}

const pageOf = (win) => ({
  contentSize: () => {
    const [width, height] = win.getContentSize()
    return { width, height }
  },
  scaleFactor: () => displayScaleFor(win),
  shoot: async (area) => {
    const image = await win.webContents.capturePage(area)
    if (image.isEmpty()) return null
    return {
      rows: (scaleFactor) => image.toBitmap({ scaleFactor }),
      png: (scaleFactor) => image.toPNG({ scaleFactor })
    }
  }
})

const pictureOf = (image) => ({
  image,
  previewUrl: (size, scaleFactor) =>
    size
      ? image.resize({ ...size, quality: 'good' }).toDataURL({})
      : image.toDataURL({ scaleFactor }),
  png: (scaleFactor) => image.toPNG({ scaleFactor })
})

const windowOf = (caller) => BrowserWindow.fromWebContents(caller.sender)

export const imageExport = startImageExport({
  pageOf: (caller) => {
    const win = windowOf(caller)
    return win ? pageOf(win) : null
  },
  pictureOf: ({ rows, width, height }, scaleFactor) => {
    const bitmap = Buffer.from(rows.buffer, rows.byteOffset, rows.byteLength)
    return pictureOf(nativeImage.createFromBitmap(bitmap, { width, height, scaleFactor }))
  },
  copyPicture: (picture) => clipboard.writeImage(picture.image),
  saveTarget: async (name, caller) => {
    const { canceled, filePath } = await dialog.showSaveDialog(windowOf(caller), {
      title: t('dialog.exportImage'),
      defaultPath: `${name}.png`,
      filters: [{ name: t('fileFilter.png'), extensions: ['png'] }]
    })
    return canceled || !filePath ? null : filePath
  },
  keepBytes: (path, bytes) => writeFile(path, bytes)
})
