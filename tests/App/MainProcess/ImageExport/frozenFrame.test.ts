import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class FakeImageView {
  public readonly drawn: { image: unknown; bounds: unknown } = { image: null, bounds: null }
  public setImage(image: unknown): void {
    this.drawn.image = image
  }
  public setBounds(bounds: unknown): void {
    this.drawn.bounds = bounds
  }
}

vi.mock('electron', () => ({
  ImageView: FakeImageView,
  nativeImage: { createEmpty: (): string => 'still' }
}))

const { nativeImage } = await import('electron')
const { freezeFrame, thawFrame } =
  await import('../../../../src/App/MainProcess/ImageExport/frozenFrame')

interface FakeWindow extends EventEmitter {
  readonly children: FakeImageView[]
  readonly webContents: EventEmitter & { capturePage: () => Promise<Electron.NativeImage> }
  readonly contentView: {
    addChildView: (view: object) => void
    removeChildView: (view: object) => void
  }
  ['getContentSize']: () => number[]
  isDestroyed: () => boolean
  destroy: () => void
  release: () => void
}

function windowOf(): FakeWindow {
  const children: FakeImageView[] = []
  const waiting: (() => void)[] = []
  const life = { isOver: false }
  const webContents = Object.assign(new EventEmitter(), {
    capturePage: async (): Promise<Electron.NativeImage> =>
      new Promise((resolve) => {
        waiting.push(() => {
          resolve(nativeImage.createEmpty())
        })
      })
  })
  return Object.assign(new EventEmitter(), {
    children,
    webContents,
    contentView: {
      addChildView: (view: object): void => {
        if (view instanceof FakeImageView) children.push(view)
      },
      removeChildView: (view: object): void => {
        children.splice(
          children.findIndex((child) => child === view),
          1
        )
      }
    },
    ['getContentSize']: (): number[] => {
      if (life.isOver) throw new Error('Object has been destroyed')
      return [900, 600]
    },
    isDestroyed: (): boolean => life.isOver,
    destroy: (): void => {
      life.isOver = true
    },
    release: (): void => {
      for (const done of waiting.splice(0)) done()
    }
  })
}

async function frozen(shown: FakeWindow): Promise<void> {
  const freezing = freezeFrame(shown)
  shown.release()
  await freezing
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('the still frame over a window', () => {
  it('is one cover the size of the page, however many freezes overlap', async () => {
    const shown = windowOf()
    const first = freezeFrame(shown)
    const second = freezeFrame(shown)
    shown.release()
    await Promise.all([first, second])
    expect(shown.children).toHaveLength(1)
    expect(shown.children[0]?.drawn).toEqual({
      image: 'still',
      bounds: { x: 0, y: 0, width: 900, height: 600 }
    })
    thawFrame(shown)
    expect(shown.children).toEqual([])
  })

  it('is never laid over a window closed while its picture was taken', async () => {
    const shown = windowOf()
    const freezing = freezeFrame(shown)
    shown.destroy()
    shown.release()
    await expect(freezing).resolves.toBeUndefined()
    expect(shown.children).toEqual([])
  })

  it('is never laid when the thaw comes before the picture', async () => {
    const shown = windowOf()
    const freezing = freezeFrame(shown)
    thawFrame(shown)
    shown.release()
    await freezing
    expect(shown.children).toEqual([])
  })

  for (const [what, emit] of [
    [
      'the page reloads',
      (shown: FakeWindow): unknown => shown.webContents.emit('did-start-loading')
    ],
    [
      'the page crashes',
      (shown: FakeWindow): unknown => shown.webContents.emit('render-process-gone')
    ],
    ['the window is resized', (shown: FakeWindow): unknown => shown.emit('resize')]
  ] as const) {
    it(`is lifted when ${what}`, async () => {
      const shown = windowOf()
      await frozen(shown)
      emit(shown)
      expect(shown.children).toEqual([])
      expect(shown.listenerCount('resize') + shown.webContents.eventNames().length).toBe(0)
    })
  }

  it('is lifted after a while even if nothing thaws it', async () => {
    const shown = windowOf()
    await frozen(shown)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(shown.children).toEqual([])
  })

  it('asks nothing of a window it never covered', () => {
    const shown = windowOf()
    thawFrame(shown)
    expect(shown.children).toEqual([])
  })
})
