import { describe, expect, it } from 'vitest'
import { fileNameOf } from '../../../src/Shared/Kernel/fileNameOf'

describe('fileNameOf', () => {
  it.each([
    ['/home/ada/notes.txt', 'notes.txt'],
    [String.raw`C:\Users\ada\notes.txt`, 'notes.txt'],
    [String.raw`C:\Users/ada\mixed/notes.txt`, 'notes.txt'],
    ['notes.txt', 'notes.txt'],
    ['/home/ada/', ''],
    ['', '']
  ])('names %j as %j', (path, name) => {
    expect(fileNameOf(path)).toBe(name)
  })
})
