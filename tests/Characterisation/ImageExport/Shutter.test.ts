import { describe, expect, it, vi } from 'vitest'
import { SHUTTER, playShutter } from './shotSubject'

interface Sound {
  readonly started: number[]
  readonly bursts: { frames: number; rate: number }[]
  readonly bands: { type: string; hz: number }[]
  readonly levels: [number, number][]
  closed: number
}

// A stand-in for the platform's audio: what was built and when it starts.
function fakeAudio(): { audioContext: unknown; sound: Sound } {
  const sound: Sound = { started: [], bursts: [], bands: [], levels: [], closed: 0 }
  const node = { connect: (next: unknown): unknown => next }
  // Built with new, as the platform's is: a function that answers an
  // object is one.
  function audioContext(): object {
    return {
      sampleRate: 48_000,
      currentTime: 10,
      destination: node,
      createBuffer: (_channels: number, frames: number, rate: number): object => {
        sound.bursts.push({ frames, rate })
        return { ['getChannelData']: (): Float32Array => new Float32Array(frames) }
      },
      createBufferSource: (): object => ({
        ...node,
        start: (when: number): number => sound.started.push(when)
      }),
      createBiquadFilter: (): object => {
        const band = { type: '', frequency: { value: 0 }, ['Q']: { value: 0 }, ...node }
        queueMicrotask(() => sound.bands.push({ type: band.type, hz: band.frequency.value }))
        return band
      },
      createGain: (): object => ({
        gain: {
          setValueAtTime: (gain: number, when: number): number => sound.levels.push([gain, when]),
          exponentialRampToValueAtTime: (): void => undefined
        },
        ...node
      }),
      close: (): void => {
        sound.closed += 1
      }
    }
  }
  return { audioContext, sound }
}

function brokenAudio(): never {
  throw new Error('no audio device')
}

describe('the shutter’s sound', () => {
  it('is two clicks, the second after the first and softer', () => {
    expect(SHUTTER).toEqual({
      clicks: [
        { at: 0, gain: 0.16, ms: 14, hz: 2400 },
        { at: 0.085, gain: 0.1, ms: 22, hz: 1500 }
      ],
      totalMs: 260
    })
  })

  it('starts each click at its time from now, at its own loudness', () => {
    const { audioContext, sound } = fakeAudio()
    playShutter({ audioContext })
    expect(sound.started).toEqual([10, 10.085])
    expect(sound.levels).toEqual([
      [0.16, 10],
      [0.1, 10.085]
    ])
  })

  it('makes each click a burst of noise of its own length, through a band of its own pitch', async () => {
    const { audioContext, sound } = fakeAudio()
    playShutter({ audioContext })
    await Promise.resolve()
    expect(sound.bursts).toEqual([
      { frames: 672, rate: 48_000 },
      { frames: 1056, rate: 48_000 }
    ])
    expect(sound.bands).toEqual([
      { type: 'bandpass', hz: 2400 },
      { type: 'bandpass', hz: 1500 }
    ])
  })

  it('is silent where it is turned off', () => {
    const { audioContext, sound } = fakeAudio()
    playShutter({ audioContext, isEnabled: false })
    expect(sound.started).toEqual([])
  })

  it('is silent, and harmless, where there is no audio or it will not start', () => {
    for (const audioContext of [undefined, null, 'audio', brokenAudio]) {
      expect(() => {
        playShutter({ audioContext })
      }).not.toThrow()
    }
  })

  it('lets go of the audio once the sound has played, and not before', () => {
    vi.useFakeTimers()
    const { audioContext, sound } = fakeAudio()
    playShutter({ audioContext })
    vi.advanceTimersByTime(SHUTTER.totalMs - 1)
    expect(sound.closed).toBe(0)
    vi.advanceTimersByTime(1)
    expect(sound.closed).toBe(1)
    vi.useRealTimers()
  })
})
