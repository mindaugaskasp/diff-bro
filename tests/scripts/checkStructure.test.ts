import { describe, expect, it } from 'vitest'
import { repoRelative, staleEntries } from '../../scripts/lib/structure.mjs'

// A backslash key matches nothing in LEGACY_SIZE: the Windows release once crashed on it.
describe('repoRelative', () => {
  it('keys a Windows lint result the way LEGACY_SIZE is written', () => {
    expect(
      repoRelative('D:\\a\\diff-bro\\diff-bro\\', 'D:\\a\\diff-bro\\diff-bro\\src\\sized\\probe.js')
    ).toBe('src/sized/probe.js')
  })

  it('keys a POSIX lint result the same way', () => {
    expect(repoRelative('/home/x/diff-bro/', '/home/x/diff-bro/src/sized/probe.js')).toBe(
      'src/sized/probe.js'
    )
  })

  it('accepts a root with no trailing separator', () => {
    expect(repoRelative('D:\\a\\diff-bro\\diff-bro', 'D:\\a\\diff-bro\\diff-bro\\src\\a.js')).toBe(
      'src/a.js'
    )
  })

  // replace() would cut the first occurrence and key the file 'diff-bro/src/a.js'.
  it('strips the root prefix, not a later repeat of it', () => {
    expect(repoRelative('/w/diff-bro/', '/w/diff-bro/src/diff-bro/a.js')).toBe('src/diff-bro/a.js')
  })
})

describe('staleEntries', () => {
  const legacy = { 'src/big.js': { fn: 100, file: 300 } }

  it('is silent when the file measures exactly its cap', () => {
    expect(staleEntries(legacy, { 'src/big.js': { fn: 100, file: 300 } })).toEqual([])
  })

  // An entry left behind once its cap is beaten rots into permanent permission.
  it('flags an entry the file has beaten', () => {
    const stale = staleEntries(legacy, { 'src/big.js': { fn: 100, file: 240 } })
    expect(stale).toHaveLength(1)
    expect(stale[0]).toMatchObject({ file: 'src/big.js', kind: 'file', cap: 300, actual: 240 })
  })

  it('flags a beaten function cap independently of the file cap', () => {
    const stale = staleEntries(legacy, { 'src/big.js': { fn: 55, file: 300 } })
    expect(stale).toEqual([{ file: 'src/big.js', kind: 'fn', cap: 100, actual: 55 }])
  })

  it('flags an entry whose file no longer exists', () => {
    expect(staleEntries(legacy, {})).toEqual([
      { file: 'src/big.js', kind: 'gone', cap: 0, actual: 0 }
    ])
  })

  it('says nothing about a file with no entry', () => {
    expect(staleEntries({}, { 'src/big.js': { fn: 10, file: 20 } })).toEqual([])
  })
})
