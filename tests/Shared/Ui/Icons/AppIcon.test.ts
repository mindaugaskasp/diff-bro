import { describe, expect, it } from 'vitest'
import AppIcon from '../../../../src/Shared/Ui/Icons/AppIcon.vue'
import { mountComponent } from '../mountComponent'

const icon = (name: string, title?: string): SVGSVGElement =>
  mountComponent(AppIcon, title === undefined ? { name } : { name, title }).find(
    'svg.app-icon',
    SVGSVGElement
  )

const shapesOf = (svg: SVGSVGElement): string[] =>
  [...svg.children].map((shape) => shape.tagName.toLowerCase())

describe('AppIcon', () => {
  it('hides an untitled icon from assistive technology', () => {
    const svg = icon('copy')
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.hasAttribute('aria-label')).toBe(false)
    expect(svg.hasAttribute('role')).toBe(false)
  })

  it('names a titled icon as an image', () => {
    const svg = icon('copy', 'Copy')
    expect(svg.hasAttribute('aria-hidden')).toBe(false)
    expect(svg.getAttribute('aria-label')).toBe('Copy')
    expect(svg.getAttribute('role')).toBe('img')
  })

  it('draws rects and paths in the order the icon lists them', () => {
    const svg = icon('copy')
    expect(shapesOf(svg)).toEqual(['rect', 'path'])
    expect(svg.querySelector('rect')?.getAttribute('rx')).toBe('2')
    expect(svg.querySelector('path')?.hasAttribute('fill')).toBe(false)
  })

  it('draws lines, and fills a solid circle with the ink instead of stroking it', () => {
    const svg = icon('list')
    expect(shapesOf(svg)).toEqual(['line', 'line', 'line', 'circle', 'circle', 'circle'])
    expect(svg.querySelector('line')?.getAttribute('x2')).toBe('20')
    expect(svg.querySelector('circle')?.getAttribute('fill')).toBe('currentColor')
    expect(svg.querySelector('circle')?.getAttribute('stroke')).toBe('none')
  })

  it('strokes an outlined circle', () => {
    const circle = icon('clear').querySelector('circle')
    expect(circle?.getAttribute('r')).toBe('9')
    expect(circle?.hasAttribute('fill')).toBe(false)
    expect(circle?.hasAttribute('stroke')).toBe(false)
  })

  it('fills a solid path', () => {
    const path = icon('star-filled').querySelector('path')
    expect(path?.getAttribute('fill')).toBe('currentColor')
    expect(path?.getAttribute('stroke')).toBe('none')
  })

  it('draws nothing for a name it does not know', () => {
    expect(shapesOf(icon('no-such-icon'))).toEqual([])
  })
})
