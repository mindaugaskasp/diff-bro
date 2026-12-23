import { describe, expect, it } from 'vitest'
import { useSubmitChord } from '../../../../src/Shared/Ui/Keyboard/useSubmitChord'

function chordOver(isReady: boolean): {
  submitted: number[]
  press: (held: KeyboardEventInit) => KeyboardEvent
} {
  const submitted: number[] = []
  const { onKeydown } = useSubmitChord({
    submit: () => submitted.push(submitted.length),
    canSubmit: () => isReady
  })
  const press = (held: KeyboardEventInit): KeyboardEvent => {
    const pressed = new KeyboardEvent('keydown', { cancelable: true, ...held })
    onKeydown(pressed)
    return pressed
  }
  return { submitted, press }
}

describe('useSubmitChord', () => {
  it.each([{ ctrlKey: true }, { metaKey: true }])('submits on Enter with %j', (held) => {
    const { submitted, press } = chordOver(true)
    expect(press({ key: 'Enter', ...held }).defaultPrevented).toBe(true)
    expect(submitted).toEqual([0])
  })

  it('keeps the chord from the field, and submits nothing, while there is nothing to submit', () => {
    const { submitted, press } = chordOver(false)
    expect(press({ key: 'Enter', ctrlKey: true }).defaultPrevented).toBe(true)
    expect(submitted).toEqual([])
  })

  it('leaves a plain Enter, and any other chord, to the field', () => {
    const { submitted, press } = chordOver(true)
    expect(press({ key: 'Enter' }).defaultPrevented).toBe(false)
    expect(press({ key: 's', ctrlKey: true }).defaultPrevented).toBe(false)
    expect(submitted).toEqual([])
  })
})
