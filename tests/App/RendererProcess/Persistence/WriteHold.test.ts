import { describe, expect, it } from 'vitest'
import { WriteHold } from '../../../../src/App/RendererProcess/Persistence/WriteHold'

describe('WriteHold', () => {
  it('holds nothing until told which names to hold', () => {
    expect(new WriteHold().isHeld('settings')).toBe(false)
  })

  it('keeps the latest write to each held name and hands them back once', () => {
    const hold = new WriteHold()
    hold.hold(['settings', 'theme'])
    hold.keep('settings', 'a')
    hold.keep('settings', 'b')
    hold.keep('theme', 'dark')
    expect(hold.takeHeld()).toEqual([
      ['settings', 'b'],
      ['theme', 'dark']
    ])
    expect(hold.isHeld('settings')).toBe(false)
    expect(hold.takeHeld()).toEqual([])
  })

  it('drops what an earlier hold kept when a new one starts', () => {
    const hold = new WriteHold()
    hold.hold(['settings'])
    hold.keep('settings', 'old')
    hold.hold(['theme'])
    expect(hold.isHeld('settings')).toBe(false)
    expect(hold.isHeld('theme')).toBe(true)
    expect(hold.takeHeld()).toEqual([])
  })
})
