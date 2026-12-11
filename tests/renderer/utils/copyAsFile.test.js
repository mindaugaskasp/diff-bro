import { describe, expect, it } from 'vitest'
import { diffPatchFile } from '../../../src/renderer/src/utils/copyAsFile'

const textDiff = (over = {}) => ({
  ready: true,
  isStreamed: false,
  comparableKind: 'text',
  left: { name: 'config-v1.json' },
  right: { name: 'config-v2.json' },
  leftComparable: { text: 'a\nb\n' },
  rightComparable: { text: 'a\nc\n' },
  ...over
})

describe('diffPatchFile', () => {
  it('names the file after the left side and gives it .patch', () => {
    const file = diffPatchFile(textDiff())
    expect(file.name).toBe('config-v1.patch')
    expect(file.content).toContain('config-v1.json')
  })

  it('mirrors copyDiff guards so the pair cannot drift', () => {
    expect(diffPatchFile(textDiff({ ready: false })).error).toContain('Load two files')
    expect(diffPatchFile(textDiff({ isStreamed: true })).error).toBe('streamed')
    expect(diffPatchFile(textDiff({ comparableKind: 'spreadsheet' })).error).toContain(
      'text comparisons'
    )
  })

  it('says so when the sides are identical', () => {
    const same = textDiff({ rightComparable: { text: 'a\nb\n' } })
    expect(diffPatchFile(same).error).toContain('identical')
  })

  // The name becomes a filename in main, but it must not arrive as a path here.
  it('flattens a side name that looks like a path', () => {
    const file = diffPatchFile(textDiff({ left: { name: '../../etc/passwd' } }))
    expect(file.name).not.toContain('/')
    expect(file.name).not.toContain('..')
  })

  it('falls back when the side has no usable name', () => {
    expect(diffPatchFile(textDiff({ left: { name: '///' } })).name).toBe('diff.patch')
  })
})
