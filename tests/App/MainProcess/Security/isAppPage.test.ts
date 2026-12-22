import { describe, expect, it } from 'vitest'
import { isAppPage } from '../../../../src/App/MainProcess/Security/isAppPage'

const SERVED = 'http://localhost:5173'

describe('isAppPage', () => {
  it.each(['diffbro://bundle/index.html', 'diffbro://bundle/quicklook.html#launcher'])(
    'takes the bundle page %s',
    (url) => {
      expect(isAppPage(url, undefined)).toBe(true)
    }
  )

  it('takes a page of the dev server only while one is served', () => {
    expect(isAppPage('http://localhost:5173/quicklook.html#x', SERVED)).toBe(true)
    expect(isAppPage('http://localhost:5173/', `${SERVED}/`)).toBe(true)
    expect(isAppPage('http://localhost:5173/', undefined)).toBe(false)
    expect(isAppPage('http://localhost:5173/', '')).toBe(false)
  })

  it.each([
    'diffbro://other/index.html',
    'https://bundle/index.html',
    'http://localhost:5173.example.com/',
    'http://localhost:5174/',
    'file:///etc/hosts',
    'about:blank',
    'data:text/html,hi',
    '',
    'not a url'
  ])('refuses %s', (url) => {
    expect(isAppPage(url, SERVED)).toBe(false)
  })
})
