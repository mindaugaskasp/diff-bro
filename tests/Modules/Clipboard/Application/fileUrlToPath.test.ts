import { describe, expect, it } from 'vitest'
import { fileUrlToPath } from '../../../../src/Modules/Clipboard/Application/fileUrlToPath'

describe('fileUrlToPath', () => {
  it.each([
    'https://example.com/a.txt',
    'xfile:///tmp/a.txt',
    'file:/tmp/a.txt',
    '/tmp/a.txt',
    '',
    '# file:///tmp/a.txt',
    'file://remote.host/tmp/a.txt',
    'file:///tmp/%E0%A4%A'
  ])('is nothing for %j', (uri) => {
    expect(fileUrlToPath(uri)).toBeNull()
  })

  it('reads a path, trimmed, whatever the case of the scheme', () => {
    expect(fileUrlToPath('  file:///tmp/a%20b.txt\t')).toBe('/tmp/a b.txt')
    expect(fileUrlToPath('FILE:///tmp/a.txt')).toBe('/tmp/a.txt')
    expect(fileUrlToPath('file:///')).toBe('/')
  })

  it('takes this machine by either name', () => {
    expect(fileUrlToPath('file://localhost/tmp/a.txt')).toBe('/tmp/a.txt')
  })

  it('lets a drive letter lead, of either case, and only at the start', () => {
    expect(fileUrlToPath('file:///C:/tmp/a.txt')).toBe('C:/tmp/a.txt')
    expect(fileUrlToPath('file:///c:/tmp/a.txt')).toBe('c:/tmp/a.txt')
    expect(fileUrlToPath('file:///tmp/C:/a.txt')).toBe('/tmp/C:/a.txt')
    expect(fileUrlToPath('file:///CD:/a.txt')).toBe('/CD:/a.txt')
  })
})
