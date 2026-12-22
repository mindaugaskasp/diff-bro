import { describe, expect, it } from 'vitest'
import { ImageCaptureService } from '../../../../src/Modules/ImageExport/Application/ImageCaptureService'
import type {
  CapturePorts,
  Page,
  Picture
} from '../../../../src/Modules/ImageExport/Application/Ports/CapturePorts'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

const PANE = { x: 0, y: 0, width: 100, height: 50 }
const CALLER = { window: 1 }

interface Desk {
  page: Page | null
  savePath: string | null
  readonly copied: Picture[]
  readonly kept: { path: string; bytes: string }[]
  readonly asked: unknown[][]
}

const pageOf = (scaleFactor = 1): Page => ({
  contentSize: () => ({ width: 800, height: 600 }),
  scaleFactor: () => scaleFactor,
  shoot: async (area) =>
    Promise.resolve({
      rows: (scale) => new Uint8Array(area.width * scale * area.height * scale * 4),
      png: () => new Uint8Array(0)
    }),
  freeze: async () => Promise.resolve(),
  thaw: (): void => undefined
})

function serviceOver(given: Partial<Desk> = {}): { pictures: ImageCaptureService; desk: Desk } {
  const desk: Desk = { page: pageOf(), savePath: null, copied: [], kept: [], asked: [], ...given }
  const ports: CapturePorts = {
    pageOf: (caller) => {
      desk.asked.push(['page', caller])
      return desk.page
    },
    pictureOf: ({ width, height }, scaleFactor) => {
      const picture: Picture = {
        previewUrl: (size, scale) =>
          `${size ? 'small' : 'whole'} ${width.toString()}x${height.toString()}@${scale.toString()}`,
        png: (scale) =>
          new TextEncoder().encode(`png@${scale.toString()} of ${scaleFactor.toString()}`),
        copy: (): Promise<void> => {
          desk.copied.push(picture)
          return Promise.resolve()
        }
      }
      return picture
    },
    saveTarget: async (name, caller) => {
      desk.asked.push(['save', name, caller])
      return Promise.resolve(desk.savePath)
    },
    keepBytes: async (path, bytes) => {
      desk.kept.push({ path, bytes: new TextDecoder().decode(bytes) })
      return Promise.resolve()
    }
  }
  return { pictures: new ImageCaptureService(ports), desk }
}

describe('ImageCaptureService.capture', () => {
  it('shows the picture at the scale of the page of the window that asked', async () => {
    const { pictures, desk } = serviceOver({ page: pageOf(2) })
    expect(await pictures.capture(PANE, CALLER)).toEqual(
      ok({ previewUrl: 'whole 200x100@2', width: 200, height: 100 })
    )
    expect(desk.asked).toEqual([['page', CALLER]])
  })

  it('refuses where the asker has no window, an area that cannot be taken, and a shot of nothing', async () => {
    expect(await serviceOver({ page: null }).pictures.capture(PANE, CALLER)).toEqual(
      err('no-window')
    )
    expect(await serviceOver().pictures.capture({ ...PANE, width: 1 }, CALLER)).toEqual(
      err('bad-rect')
    )
    const blank = { ...pageOf(), shoot: async (): Promise<null> => Promise.resolve(null) }
    expect(await serviceOver({ page: blank }).pictures.capture(PANE, CALLER)).toEqual(
      err('bad-rect')
    )
  })

  it('is no picture where the one strip cannot be held', async () => {
    const tall = {
      ...pageOf(),
      contentSize: (): { width: number; height: number } => ({ width: 8192, height: 8192 }),
      scaleFactor: (): number => 6
    }
    const whole = { x: 0, y: 0, width: 8192, height: 8192 }
    expect(await serviceOver({ page: tall }).pictures.capture(whole, CALLER)).toEqual(err('empty'))
  })
})

describe('ImageCaptureService.appendSlice and stitch', () => {
  it('joins the strips, starting afresh at a first one', async () => {
    const { pictures } = serviceOver()
    await pictures.appendSlice({ rect: PANE, isFirst: true }, CALLER)
    await pictures.appendSlice({ rect: PANE, isFirst: false }, CALLER)
    expect(pictures.stitch(CALLER)).toEqual(
      ok({ previewUrl: 'whole 100x100@1', width: 100, height: 100 })
    )
    await pictures.appendSlice({ rect: PANE, isFirst: false }, CALLER)
    expect(await pictures.appendSlice({ rect: PANE, isFirst: true }, CALLER)).toEqual(ok(null))
    expect(pictures.stitch(CALLER)).toMatchObject({ value: { height: 50 } })
  })

  it('refuses where the asker has no window, and a strip that cannot be taken', async () => {
    const { pictures, desk } = serviceOver()
    expect(await pictures.appendSlice({ rect: 'none', isFirst: true }, CALLER)).toEqual(
      err('bad-rect')
    )
    desk.page = null
    expect(await pictures.appendSlice({ rect: PANE, isFirst: true }, CALLER)).toEqual(
      err('no-window')
    )
    expect(pictures.stitch(CALLER)).toEqual(err('no-window'))
  })

  it('shows a picture wider than its dialog as a smaller one, at any scale', async () => {
    const wide = { x: 0, y: 0, width: 780, height: 50 }
    for (const scale of [1, 2]) {
      const { pictures } = serviceOver({ page: pageOf(scale) })
      const shown = `small ${(780 * scale).toString()}x${(50 * scale).toString()}@${scale.toString()}`
      expect(await pictures.capture(wide, CALLER)).toEqual(
        ok({ previewUrl: shown, width: 780 * scale, height: 50 * scale })
      )
      const fitting = `whole ${(720 * scale).toString()}x${(50 * scale).toString()}@${scale.toString()}`
      expect(await pictures.capture({ ...wide, width: 720 }, CALLER)).toEqual(
        ok({ previewUrl: fitting, width: 720 * scale, height: 50 * scale })
      )
    }
  })

  it('shows a picture too tall to show whole as a smaller one', async () => {
    const { pictures } = serviceOver({ page: pageOf(2) })
    const strip = { x: 0, y: 0, width: 100, height: 600 }
    for (let taken = 0; taken < 4; taken += 1) {
      await pictures.appendSlice({ rect: strip, isFirst: taken === 0 }, CALLER)
    }
    expect(pictures.stitch(CALLER)).toEqual(
      ok({ previewUrl: 'small 200x4800@2', width: 200, height: 4800 })
    )
  })
})

describe('ImageCaptureService.copy, save and forget', () => {
  it('copies the picture last taken, and has none before one is', async () => {
    const { pictures, desk } = serviceOver()
    expect(await pictures.copy()).toEqual(err('nothing-captured'))
    await pictures.capture(PANE, CALLER)
    expect(await pictures.copy()).toEqual(ok(null))
    expect(desk.copied).toHaveLength(1)
  })

  it('saves it as a PNG at the scale it was taken at, under a safe name', async () => {
    const { pictures, desk } = serviceOver({ page: pageOf(2), savePath: '/out/a.png' })
    expect(await pictures.save('a', CALLER)).toEqual(err('nothing-captured'))
    await pictures.capture(PANE, CALLER)
    expect(await pictures.save('../a/b', CALLER)).toEqual(ok({ path: '/out/a.png' }))
    expect(desk.asked.at(-1)).toEqual(['save', '-a-b', CALLER])
    expect(desk.kept).toEqual([{ path: '/out/a.png', bytes: 'png@2 of 2' }])
  })

  it('writes nothing where the person closes the dialog', async () => {
    const { pictures, desk } = serviceOver()
    await pictures.capture(PANE, CALLER)
    expect(await pictures.save('a', CALLER)).toEqual(err('cancelled'))
    expect(desk.kept).toEqual([])
  })

  it('lets go of the picture and of any strips', async () => {
    const { pictures } = serviceOver()
    await pictures.capture(PANE, CALLER)
    await pictures.appendSlice({ rect: PANE, isFirst: true }, CALLER)
    pictures.forget()
    expect([await pictures.copy(), pictures.stitch(CALLER)]).toEqual([
      err('nothing-captured'),
      err('empty')
    ])
  })
})
