import { describe, expect, it } from 'vitest'
import { diffFormatTag, readEntries } from '../../../src/renderer/src/utils/vaultEntries.js'

const fileNamed = (name: string): object => ({ mode: 'file', left: { name }, right: null })

describe('a store file someone edited by hand', () => {
  it('names no format after a key every object inherits', () => {
    expect(diffFormatTag(fileNamed('a.constructor'))).toBe('constructor')
  })

  it('passes over an entry that is not an object, and keeps the rest', () => {
    const kept = { id: 'd1', name: 'Mine', createdAt: 1, expiresAt: null, iv: 'x', ['data']: 'y' }
    const file = JSON.stringify({ entries: [null, kept, 'text', 7] })
    const read: unknown = readEntries(file, 'Untitled')
    expect(read).toEqual([expect.objectContaining({ id: 'd1', name: 'Mine' })])
  })
})
