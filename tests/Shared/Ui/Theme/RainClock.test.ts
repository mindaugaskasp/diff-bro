import { afterEach, describe, expect, it, vi } from 'vitest'
import { RainClock } from '../../../../src/Shared/Ui/Theme/RainClock'
import { RainField, STEPS_PER_SECOND } from '../../../../src/Shared/Ui/Theme/RainField'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function clockOn(): { clock: RainClock; frames: FrameRequestCallback[]; steps: number[] } {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  const frames: FrameRequestCallback[] = []
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame))
  vi.stubGlobal('cancelAnimationFrame', () => undefined)
  const steps: number[] = []
  const field = new RainField(
    {
      setTransform: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      fillStyle: '',
      font: '',
      textBaseline: 'top'
    },
    11
  )
  vi.spyOn(field, 'step').mockImplementation((time) => void steps.push(time))
  return { clock: new RainClock(field), frames, steps }
}

describe('RainClock', () => {
  it('steps at once, then once a beat', () => {
    const { clock, frames, steps } = clockOn()
    clock.start()
    for (let beat = 0; beat < STEPS_PER_SECOND; beat += 1) {
      frames.at(-1)?.(beat)
      vi.advanceTimersByTime(1000 / STEPS_PER_SECOND)
    }
    expect(steps).toHaveLength(STEPS_PER_SECOND)
    clock.stop()
  })

  it('asks for no second frame while one is still waiting', () => {
    const { clock, frames } = clockOn()
    clock.start()
    vi.advanceTimersByTime(1000)
    expect(frames).toHaveLength(1)
    clock.stop()
  })

  it('asks for nothing once stopped', () => {
    const { clock, frames } = clockOn()
    clock.start()
    clock.stop()
    vi.advanceTimersByTime(1000)
    expect(frames).toHaveLength(1)
  })
})
