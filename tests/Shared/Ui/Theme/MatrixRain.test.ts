import { afterEach, describe, expect, it, vi } from 'vitest'
import MatrixRain from '../../../../src/Shared/Ui/Theme/MatrixRain.vue'
import { mountComponent } from '../mountComponent'

afterEach(() => {
  vi.restoreAllMocks()
})

const askedCanvases = (): HTMLCanvasElement[] => {
  const asked: HTMLCanvasElement[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function noContext(
    this: HTMLCanvasElement
  ): null {
    asked.push(this)
    return null
  })
  return asked
}

describe('MatrixRain', () => {
  it('starts the rain on its own canvas, hidden from assistive technology', () => {
    const asked = askedCanvases()
    const canvas = mountComponent(MatrixRain, {}).find('canvas.matrix-rain', HTMLCanvasElement)
    expect(asked).toEqual([canvas])
    expect(canvas.getAttribute('aria-hidden')).toBe('true')
    expect(canvas.classList.contains('fill')).toBe(false)
  })

  it('marks a canvas that fills its pane', () => {
    askedCanvases()
    const canvas = mountComponent(MatrixRain, { isFilling: true }).find('canvas')
    expect(canvas.classList.contains('fill')).toBe(true)
  })
})
