import { describe, expect, it } from 'vitest'
import { openCamera } from './captureSubject'

const PANE = { x: 260, y: 90, width: 900, height: 640 }
const STRIP = { x: 260, y: 90, width: 900, height: 600 }

describe('a picture of what fits its pane', () => {
  it('is one shot of the area asked for, at the display’s own scale', async () => {
    const camera = await openCamera()
    expect(await camera.capture({ ...PANE, width: 700 })).toEqual({
      previewUrl: 'data:image/png;whole,1400x1280@2',
      width: 1400,
      height: 1280
    })
    expect(camera.studio.shots).toEqual([{ ...PANE, width: 700 }])
  })

  it('is shown no wider than its dialog, and kept whole', async () => {
    const camera = await openCamera()
    expect(await camera.capture(PANE)).toEqual({
      previewUrl: 'data:image/png;preview,1440x1024@0',
      width: 1800,
      height: 1280
    })
    await camera.copy()
    expect(camera.studio.copied[0]).toMatchObject({ width: 1800, height: 1280 })
  })

  it('is taken of the area cut to the page, never past it', async () => {
    const camera = await openCamera()
    await camera.capture({ x: 1000, y: 700, width: 5000, height: 5000 })
    expect(camera.studio.shots).toEqual([{ x: 1000, y: 700, width: 200, height: 100 }])
  })

  it('is at a scale of one where the display says none, or cannot be asked', async () => {
    const silent = await openCamera({ scale: 0 })
    expect(await silent.capture(PANE)).toMatchObject({ width: 900, height: 640 })
    const broken = await openCamera({ isDisplayBroken: true })
    expect(await broken.capture(PANE)).toMatchObject({ width: 900, height: 640 })
  })

  it('is refused for an area that cannot be photographed, and nothing is shot', async () => {
    const camera = await openCamera()
    expect(await camera.capture({ x: 0, y: 0, width: 10, height: 10 })).toEqual({
      refusal: 'bad-rect'
    })
    expect(await camera.capture('everything')).toEqual({ refusal: 'bad-rect' })
    expect(camera.studio.shots).toEqual([])
  })

  it('is refused where the page gave nothing back', async () => {
    const camera = await openCamera({ isShotEmpty: true })
    expect(await camera.capture(PANE)).toEqual({ refusal: 'bad-rect' })
  })

  it('is refused where the asker has no window', async () => {
    const camera = await openCamera({ hasWindow: false })
    expect(await camera.capture(PANE)).toEqual({ refusal: 'no-window' })
    expect(await camera.appendSlice(PANE, true)).toEqual({ refusal: 'no-window' })
    expect(await camera.stitch()).toEqual({ refusal: 'no-window' })
  })
})

describe('the size of a shot', () => {
  it('is what its PNG measures, where its rows are not at the display’s scale', async () => {
    const camera = await openCamera({ scale: 2, bitmapScale: 1 })
    expect(await camera.capture(PANE)).toMatchObject({ width: 900, height: 640 })
  })

  it('is refused where neither the scale nor the PNG accounts for its rows', async () => {
    const camera = await openCamera({ scale: 2, bitmapScale: 1, pngScale: 3 })
    expect(await camera.capture(PANE)).toEqual({ refusal: 'bad-rect' })
  })
})

describe('a tall picture, taken a strip at a time', () => {
  it('is its strips joined top to bottom', async () => {
    const camera = await openCamera()
    expect(await camera.appendSlice(STRIP, true)).toBeNull()
    expect(await camera.appendSlice(STRIP)).toBeNull()
    expect(await camera.appendSlice({ ...STRIP, height: 100 })).toBeNull()
    expect(await camera.stitch()).toEqual({
      previewUrl: 'data:image/png;preview,1440x2080@0',
      width: 1800,
      height: 2600
    })
    await camera.copy()
    expect(camera.studio.copied[0]?.strips).toEqual([1, 2, 3])
  })

  it('starts afresh at a first strip, so an abandoned run is not on top of it', async () => {
    const camera = await openCamera()
    await camera.appendSlice(STRIP, true)
    await camera.appendSlice(STRIP)
    await camera.appendSlice(STRIP, true)
    expect(await camera.stitch()).toMatchObject({ height: 1200 })
  })

  it('is refused a strip that cannot be photographed, and keeps the ones it has', async () => {
    const camera = await openCamera()
    await camera.appendSlice(STRIP, true)
    expect(await camera.appendSlice({ x: 0, y: 0, width: 1, height: 1 })).toEqual({
      refusal: 'bad-rect'
    })
    expect(await camera.stitch()).toMatchObject({ height: 1200 })
  })

  it('is no picture where there are no strips, or where they cannot be joined', async () => {
    const camera = await openCamera()
    expect(await camera.stitch()).toEqual({ refusal: 'empty' })
    await camera.appendSlice(STRIP, true)
    await camera.appendSlice({ ...STRIP, width: 400 })
    expect(await camera.stitch()).toEqual({ refusal: 'empty' })
  })

  it('lets go of its strips once joined', async () => {
    const camera = await openCamera()
    await camera.appendSlice(STRIP, true)
    await camera.stitch()
    expect(await camera.stitch()).toEqual({ refusal: 'empty' })
  })

  it('does not go on top of a picture taken in one shot after it', async () => {
    const camera = await openCamera()
    await camera.appendSlice(STRIP, true)
    expect(await camera.capture(PANE)).toMatchObject({ height: 1280 })
  })

  it('is shown smaller where it is too tall to show whole, and kept whole', async () => {
    const camera = await openCamera()
    for (let strip = 0; strip < 4; strip += 1) await camera.appendSlice(STRIP, strip === 0)
    expect(await camera.stitch()).toEqual({
      previewUrl: 'data:image/png;preview,1440x3840@0',
      width: 1800,
      height: 4800
    })
    await camera.copy()
    expect(camera.studio.copied[0]).toMatchObject({ width: 1800, height: 4800 })
  })
})

describe('the picture last taken', () => {
  it('is copied whole, at the scale it was taken at', async () => {
    const camera = await openCamera()
    await camera.capture(PANE)
    expect(await camera.copy()).toBeNull()
    expect(camera.studio.copied).toEqual([
      { width: 1800, height: 1280, scaleFactor: 2, strips: [1] }
    ])
  })

  it('is saved as a PNG where the person says, under a name that stays in that folder', async () => {
    const camera = await openCamera({ savePath: '/pictures/out.png' })
    await camera.capture(PANE)
    expect(await camera.save('../a:b')).toEqual({ path: '/pictures/out.png' })
    expect(camera.studio.dialogs).toEqual([
      {
        title: 'dialog.exportImage',
        defaultPath: '-a-b.png',
        filters: [{ name: 'fileFilter.png', extensions: ['png'] }]
      }
    ])
    expect(camera.studio.written).toEqual([
      { path: '/pictures/out.png', bytes: 'PNG 1800x1280@2 strips 1' }
    ])
  })

  it('is not written where the person closes the dialog', async () => {
    const camera = await openCamera()
    await camera.capture(PANE)
    expect(await camera.save('diff')).toEqual({ isCancelled: true })
    expect(camera.studio.written).toEqual([])
  })

  it('is nothing to copy or save before a picture is taken', async () => {
    const camera = await openCamera({ savePath: '/pictures/out.png' })
    expect(await camera.copy()).toEqual({ refusal: 'nothing-captured' })
    expect(await camera.save('diff')).toEqual({ refusal: 'nothing-captured' })
    expect([camera.studio.copied, camera.studio.dialogs]).toEqual([[], []])
  })

  it('is the newest, where one was taken after another', async () => {
    const camera = await openCamera()
    await camera.capture(PANE)
    await camera.capture({ ...PANE, height: 100 })
    await camera.copy()
    expect(camera.studio.copied[0]).toMatchObject({ height: 200, strips: [2] })
  })

  it('is kept where a later picture fails', async () => {
    const camera = await openCamera()
    await camera.capture(PANE)
    await camera.capture('nothing')
    expect(await camera.copy()).toBeNull()
  })

  it('is let go of, with any strips, when the person is done with it', async () => {
    const camera = await openCamera()
    await camera.capture(PANE)
    await camera.appendSlice(STRIP, true)
    await camera.forget()
    expect(await camera.copy()).toEqual({ refusal: 'nothing-captured' })
    expect(await camera.stitch()).toEqual({ refusal: 'empty' })
  })
})

describe('the still frame over a window walked in strips', () => {
  it('is a picture of the page laid over all of it, once, and lifted once', async () => {
    const camera = await openCamera({ contentSize: [1000, 700] })
    expect(await camera.freeze()).toBeNull()
    expect(await camera.freeze()).toBeNull()
    expect(await camera.thaw()).toBeNull()
    expect(await camera.thaw()).toBeNull()
    const still = '{"still":true} {"x":0,"y":0,"width":1000,"height":700}'
    expect(camera.studio.covers).toEqual([`laid ${still}`, `lifted ${still}`])
  })

  it('is refused where the asking page has no window', async () => {
    const camera = await openCamera({ hasWindow: false })
    expect(await camera.freeze()).toEqual({ refusal: 'no-window' })
    expect(await camera.thaw()).toEqual({ refusal: 'no-window' })
    expect(camera.studio.covers).toEqual([])
  })
})
