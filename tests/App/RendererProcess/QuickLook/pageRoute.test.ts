import { afterEach, describe, expect, it } from 'vitest'
import { pageRoute } from '../../../../src/App/RendererProcess/QuickLook/pageRoute'

afterEach(() => {
  history.replaceState(null, '', '/')
})

describe('the route the page was opened on', () => {
  it('is the resized window when main names it in the address', () => {
    history.replaceState(null, '', '#native')
    expect(pageRoute()).toBe('native')
  })

  it('is the overlay otherwise', () => {
    expect(pageRoute()).toBe('overlay')
    history.replaceState(null, '', '#other')
    expect(pageRoute()).toBe('overlay')
  })
})
