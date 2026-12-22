import type { ElectronApplication } from '@playwright/test'

// The OS clipboard as main reads it; a copy lands asynchronously, so poll it.
export const clipboardText = (app: ElectronApplication): Promise<string> =>
  app.evaluate(({ clipboard }) => clipboard.readText())

interface ClipboardBitmap {
  readonly width: number
  // BGRA, four bytes to a pixel; empty when the clipboard holds no image.
  readonly rows: Buffer
}

export const clipboardBitmap = async (app: ElectronApplication): Promise<ClipboardBitmap> => {
  const shot = await app.evaluate(async ({ clipboard, nativeImage }) => {
    const [entry] = await clipboard.read()
    if (entry?.types.includes('image/png') !== true) return { width: 0, rows: '' }
    const png = await entry.getType('image/png')
    const image = nativeImage.createFromBuffer(Buffer.from(await png.arrayBuffer()))
    return { width: image.getSize().width, rows: image.toBitmap().toString('base64') }
  })
  return { width: shot.width, rows: Buffer.from(shot.rows, 'base64') }
}
