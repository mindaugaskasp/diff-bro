import { afterEach, describe, expect, it, vi } from 'vitest'
import { captureRectOf } from '../../../../src/Modules/ImageExport/Renderer/captureRectOf'
import { captureRegionOf } from '../../../../src/Modules/ImageExport/Renderer/captureRegionOf'
import { playShutter } from '../../../../src/Modules/ImageExport/Renderer/playShutter'

const COLUMN = { left: 10, top: 20, width: 300, height: 400 }

const pageOf = (node: unknown): { querySelector: (selector: string) => unknown } => ({
  querySelector: (selector) => (selector === '.content' ? node : null)
})

describe('a column that is no element of a real page', () => {
  it('is taken whole where it cannot be asked for its lines', () => {
    const bare = { ['getBoundingClientRect']: (): object => COLUMN }
    expect(captureRectOf(pageOf(bare))).toEqual({ x: 10, y: 20, width: 300, height: 400 })
  })

  it('is taken whole where what it answers for its lines is no list', () => {
    const odd = {
      ['getBoundingClientRect']: (): object => COLUMN,
      querySelectorAll: (): null => null
    }
    expect(captureRectOf(pageOf(odd))?.height).toBe(400)
  })

  it('is nothing where it cannot be measured, or measures as nothing', () => {
    expect(captureRectOf(pageOf({}))).toBeNull()
    expect(captureRectOf(pageOf('column'))).toBeNull()
    expect(captureRectOf(pageOf({ ['getBoundingClientRect']: (): null => null }))).toBeNull()
  })

  it('is looked for in the document itself where no page is given', () => {
    expect(captureRegionOf({})).toBeNull()
  })
})

describe('the shutter on the platform’s own audio', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is played through it where there is one', () => {
    const started: number[] = []
    const node = { connect: (next: unknown): unknown => next }
    function platformAudio(): object {
      return {
        sampleRate: 8000,
        currentTime: 0,
        destination: node,
        createBuffer: (_channels: number, frames: number): object => ({
          ['getChannelData']: (): Float32Array => new Float32Array(frames)
        }),
        createBufferSource: (): object => ({
          ...node,
          start: (when: number): number => started.push(when)
        }),
        createBiquadFilter: (): object => ({ frequency: {}, ['Q']: {}, ...node }),
        createGain: (): object => ({
          gain: {
            setValueAtTime: (): void => undefined,
            exponentialRampToValueAtTime: (): void => undefined
          },
          ...node
        }),
        close: async (): Promise<void> => Promise.resolve()
      }
    }
    vi.stubGlobal('AudioContext', platformAudio)
    playShutter()
    expect(started).toEqual([0, 0.085])
  })

  it('is silent where there is none, and where none is handed in', () => {
    vi.useFakeTimers()
    vi.stubGlobal('AudioContext', undefined)
    playShutter()
    const platform = vi.fn()
    vi.stubGlobal('AudioContext', platform)
    playShutter({ makeAudio: null })
    expect(platform).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
    vi.useRealTimers()
  })
})
