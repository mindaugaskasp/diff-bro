import { describe, expect, it } from 'vitest'
import { useHoverReveal } from '../../../../src/Shared/Ui/Menu/useHoverReveal'
import { mountedIn } from '../mountedIn'

const keyOnWindow = (key: string): void => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}

describe('a popover opened by hovering', () => {
  it('closes on Escape heard by the window, and on no other key', () => {
    const reveal = useHoverReveal()
    reveal.enter()
    keyOnWindow('a')
    expect(reveal.open.value).toBe(true)
    keyOnWindow('Escape')
    expect(reveal.open.value).toBe(false)
  })

  it('closes with the component that showed it', () => {
    const { answer, unmount } = mountedIn(() => useHoverReveal())
    answer.enter()
    unmount()
    expect(answer.open.value).toBe(false)
  })
})
