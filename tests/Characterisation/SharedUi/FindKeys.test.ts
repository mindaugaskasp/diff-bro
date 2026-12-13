import { describe, expect, it } from 'vitest'
import { type FindPress, findKeyAction } from './subject'

const key = (name: string, mods: Partial<FindPress> = {}): FindPress => ({
  key: name,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...mods
})

const mac = (pressed: FindPress): string | null => findKeyAction(pressed, { isMac: true })
const onPc = (pressed: FindPress): string | null => findKeyAction(pressed, { isMac: false })

describe('findKeyAction on macOS', () => {
  it('⌘F finds', () => {
    expect(mac(key('f', { metaKey: true }))).toBe('find')
  })
  it('⌘⌥F replaces', () => {
    expect(mac(key('ƒ', { metaKey: true, altKey: true, code: 'KeyF' }))).toBe('replace')
  })
  it('Ctrl+F is not find on a Mac', () => {
    expect(mac(key('f', { ctrlKey: true }))).toBeNull()
  })
  it('⌘⇧F belongs to the app menu, not find', () => {
    expect(mac(key('F', { metaKey: true, shiftKey: true }))).toBeNull()
  })
  it('⌘H is not replace on a Mac', () => {
    expect(mac(key('h', { metaKey: true }))).toBeNull()
  })
  it('⌘ with Ctrl held is not find', () => {
    expect(mac(key('f', { metaKey: true, ctrlKey: true }))).toBeNull()
  })
})

describe('findKeyAction on Windows and Linux', () => {
  it('Ctrl+F finds', () => {
    expect(onPc(key('f', { ctrlKey: true }))).toBe('find')
  })
  it('Ctrl+H replaces', () => {
    expect(onPc(key('h', { ctrlKey: true }))).toBe('replace')
  })
  it('a plain F is typing', () => {
    expect(onPc(key('f'))).toBeNull()
  })
  it('reads the physical key over the typed one', () => {
    expect(onPc(key('x', { ctrlKey: true, code: 'KeyF' }))).toBe('find')
  })
  it('Ctrl+Alt+F is neither', () => {
    expect(onPc(key('f', { ctrlKey: true, altKey: true }))).toBeNull()
  })
})
