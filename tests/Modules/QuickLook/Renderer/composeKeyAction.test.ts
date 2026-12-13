import { describe, expect, it } from 'vitest'
import { composeKeyAction } from '../../../../src/Modules/QuickLook/Renderer/composeKeyAction'

const press = (key: string, held: KeyboardEventInit = {}): KeyboardEvent =>
  new KeyboardEvent('keydown', { key, ...held })

const EVERYTHING = { canStepBack: true, canSave: true }
const NOTHING = { canStepBack: false, canSave: false }

describe('a key on the compose sheet', () => {
  it('dismisses the launcher on Escape, whatever else holds', () => {
    expect(composeKeyAction(press('Escape'), NOTHING)).toBe('dismiss')
    expect(composeKeyAction(press('Escape', { metaKey: true }), EVERYTHING)).toBe('dismiss')
  })

  it('steps back on ← only while stepping back loses nothing', () => {
    expect(composeKeyAction(press('ArrowLeft'), EVERYTHING)).toBe('back')
    expect(composeKeyAction(press('ArrowLeft'), NOTHING)).toBe('none')
    expect(composeKeyAction(press('ArrowLeft', { shiftKey: true }), EVERYTHING)).toBe('none')
  })

  it('opens in the main window on ⌘↵ or Ctrl+↵', () => {
    expect(composeKeyAction(press('Enter', { metaKey: true }), NOTHING)).toBe('open')
    expect(composeKeyAction(press('Enter', { ctrlKey: true }), NOTHING)).toBe('open')
  })

  it('saves on ⌘S in either case, and swallows it while there is nothing to save', () => {
    expect(composeKeyAction(press('s', { metaKey: true }), EVERYTHING)).toBe('save')
    expect(composeKeyAction(press('S', { ctrlKey: true }), EVERYTHING)).toBe('save')
    expect(composeKeyAction(press('s', { metaKey: true }), NOTHING)).toBe('swallowed')
  })

  it('leaves every other key to the field', () => {
    expect(composeKeyAction(press('Enter'), EVERYTHING)).toBe('none')
    expect(composeKeyAction(press('s'), EVERYTHING)).toBe('none')
    expect(composeKeyAction(press('s', { metaKey: true, altKey: true }), EVERYTHING)).toBe('none')
    expect(composeKeyAction(press('x', { ctrlKey: true }), EVERYTHING)).toBe('none')
  })
})
