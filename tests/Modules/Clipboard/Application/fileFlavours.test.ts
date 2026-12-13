import { describe, expect, it } from 'vitest'
import { fileFlavours } from '../../../../src/Modules/Clipboard/Application/fileFlavours'

const formatsOf = (paths: readonly string[], platform: string): string[] =>
  fileFlavours({ paths, platform }).map((flavour) => flavour.format)

describe('fileFlavours', () => {
  it('writes nothing when every path is blank', () => {
    expect(formatsOf(['', ''], 'darwin')).toEqual([])
  })

  it('points the macOS file URL at the first path that is not blank', () => {
    const [, url] = fileFlavours({ paths: ['', '/tmp/a.txt', '/tmp/b.txt'], platform: 'darwin' })
    expect(url?.buffer.toString('utf8')).toBe('file:///tmp/a.txt')
  })

  it('names the Windows descriptor after the first path that is not blank', () => {
    const [descriptor] = fileFlavours({
      paths: ['', String.raw`C:\out\report.md`],
      platform: 'win32'
    })
    expect(descriptor?.buffer.toString('utf16le')).toContain('report.md')
  })
})
