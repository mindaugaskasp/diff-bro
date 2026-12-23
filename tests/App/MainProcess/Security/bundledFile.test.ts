import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bundledFile } from '../../../../src/App/MainProcess/Security/bundledFile'

const ROOT = join('/app', 'build', 'renderer')

describe('bundledFile', () => {
  it('names a page or an asset of the bundle, and what it is served as', () => {
    expect(bundledFile('diffbro://bundle/index.html', ROOT)).toEqual({
      path: join(ROOT, 'index.html'),
      type: 'text/html; charset=utf-8'
    })
    expect(bundledFile('diffbro://bundle/assets/index-1.js?x=1#h', ROOT)).toEqual({
      path: join(ROOT, 'assets', 'index-1.js'),
      type: 'text/javascript; charset=utf-8'
    })
    expect(bundledFile('diffbro://bundle/assets/Font.TTF', ROOT)?.type).toBe('font/ttf')
  })

  it('keeps a path that climbs as the URL parser resolves it, inside the bundle', () => {
    expect(bundledFile('diffbro://bundle/../../main/index.js', ROOT)?.path).toBe(
      join(ROOT, 'main', 'index.js')
    )
  })

  it.each([
    'diffbro://bundle/%2e%2e/%2e%2e/etc/hosts',
    'diffbro://bundle/assets/..%2f..%2f..%2fetc%2fhosts.js',
    'diffbro://bundle/',
    'diffbro://bundle/%E0',
    'diffbro://bundle/assets/%ff.js',
    'diffbro://other/index.html',
    'file:///etc/hosts',
    'diffbro://bundle/notes.txt'
  ])('refuses %s', (url) => {
    expect(bundledFile(url, ROOT)).toBeNull()
  })
})
