import { describe, expect, it, vi } from 'vitest'
import { heightOf } from '../../../../src/Modules/Onboarding/Renderer/heightOf'

const noteOf = (height: number): HTMLElement => {
  const note = document.createElement('div')
  vi.spyOn(note, 'offsetHeight', 'get').mockReturnValue(height)
  return note
}

describe('heightOf', () => {
  it('is the height a drawn note has', () => {
    expect(heightOf(noteOf(96), 140)).toBe(96)
  })

  it('is the height expected before the note is drawn, or while it lays out at nothing', () => {
    expect(heightOf(null, 140)).toBe(140)
    expect(heightOf(noteOf(0), 44)).toBe(44)
  })
})
