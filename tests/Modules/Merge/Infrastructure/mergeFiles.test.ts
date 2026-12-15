import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAX_MERGE_BYTES } from '../../../../src/Modules/Merge/Domain/ConflictEntry/maxMergeBytes'
import { mergeFiles } from '../../../../src/Modules/Merge/Infrastructure/mergeFiles'

const world = { folder: '' }
const pathOf = (...names: string[]): string => join(world.folder, ...names)

beforeEach(() => {
  world.folder = mkdtempSync(join(tmpdir(), 'diffbro-merge-files-'))
})
afterEach(() => {
  rmSync(world.folder, { recursive: true, force: true })
})

describe('mergeFiles', () => {
  it('reads a working copy with its size', () => {
    writeFileSync(pathOf('a.txt'), 'conflicted\n')
    const copy = mergeFiles.copyAt(pathOf('a.txt'))
    expect(copy.size).toBe(11)
    expect(Buffer.from(copy.bytes ?? new Uint8Array()).toString('utf8')).toBe('conflicted\n')
  })

  it('reads no bytes of a copy over the ceiling, and none of one that is missing', () => {
    writeFileSync(pathOf('big.txt'), '')
    truncateSync(pathOf('big.txt'), MAX_MERGE_BYTES + 1)
    expect(mergeFiles.copyAt(pathOf('big.txt'))).toEqual({ size: MAX_MERGE_BYTES + 1, bytes: null })
    expect(mergeFiles.copyAt(pathOf('gone.txt'))).toEqual({ size: 0, bytes: null })
  })

  it('keeps text and bytes where it is told', () => {
    mergeFiles.keepText(pathOf('a.txt'), 'resolved\n')
    mergeFiles.keepBytes(pathOf('b.bin'), Uint8Array.from([0xff, 0x00]))
    expect(readFileSync(pathOf('a.txt'), 'utf8')).toBe('resolved\n')
    expect([...readFileSync(pathOf('b.bin'))]).toEqual([0xff, 0x00])
  })

  it('says whether a verdict was left for the launcher', () => {
    expect(mergeFiles.isVerdictLeft(pathOf('a.done'), 'written')).toBe(true)
    expect(readFileSync(pathOf('a.done'), 'utf8')).toBe('written')
    expect(mergeFiles.isVerdictLeft(pathOf('no-such-folder', 'a.done'), 'written')).toBe(false)
  })

  it('names the folder and the file of a path, and a path inside a folder', () => {
    const path = pathOf('src', 'a.txt')
    expect(mergeFiles.folderOf(path)).toBe(pathOf('src'))
    expect(mergeFiles.nameOf(path)).toBe('a.txt')
    expect(mergeFiles.inFolder(world.folder, 'src/a.txt')).toBe(path)
  })

  it('spells a place inside a folder reached through a link with forward slashes', () => {
    mkdirSync(pathOf('real', 'src'), { recursive: true })
    writeFileSync(pathOf('real', 'src', 'a.txt'), '')
    symlinkSync(pathOf('real'), pathOf('link'), 'junction')
    expect(mergeFiles.relativeTo(pathOf('link'), pathOf('real', 'src', 'a.txt'))).toBe('src/a.txt')
  })

  it('spells a place between paths that do not exist as they are written', () => {
    expect(mergeFiles.relativeTo(pathOf('none'), pathOf('none', 'src', 'a.txt'))).toBe('src/a.txt')
  })
})
