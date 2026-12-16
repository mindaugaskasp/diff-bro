import { describe, expect, it } from 'vitest'
import { bundleUrl } from '../../../../src/App/MainProcess/Window/bundleUrl'

describe('bundleUrl', () => {
  it('names a page of the bundle, with its route when it has one', () => {
    expect(bundleUrl('index.html')).toBe('diffbro://bundle/index.html')
    expect(bundleUrl('quicklook.html', '/launcher')).toBe(
      'diffbro://bundle/quicklook.html#/launcher'
    )
  })
})
