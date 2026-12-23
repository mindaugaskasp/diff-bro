import { describe, expect, it } from 'vitest'
import { sanitizedSvg } from '../../../../src/App/RendererProcess/Comparison/sanitizedSvg'

const svgOf = (svg: string): SVGSVGElement | null =>
  new DOMParser().parseFromString(svg, 'text/html').querySelector('svg')

describe('a drawing held to SVG', () => {
  it('keeps the shapes, the stylesheet and a foreignObject label', async () => {
    const drawn = await sanitizedSvg(
      '<svg id="m" viewBox="0 0 10 10"><style>#m rect{fill:red}</style><g class="node"><rect width="5" height="5"/>' +
        '<foreignObject width="5" height="5"><div><span class="nodeLabel">Hello</span></div></foreignObject></g></svg>'
    )
    const svg = svgOf(drawn)
    expect(svg?.querySelector('style')?.textContent).toBe('#m rect{fill:red}')
    expect(svg?.querySelector('rect')).not.toBeNull()
    expect(svg?.querySelector('.nodeLabel')?.textContent).toBe('Hello')
  })

  it('drops a script, an event handler and a javascript: link', async () => {
    const drawn = await sanitizedSvg(
      '<svg><script>alert(1)</script><g onclick="alert(2)"><a href="javascript:alert(3)"><text>x</text></a></g>' +
        '<foreignObject><img src="x" onerror="alert(4)"></foreignObject></svg>'
    )
    expect(drawn).not.toMatch(/script|onclick|javascript:|onerror/u)
    expect(svgOf(drawn)?.querySelector('text')?.textContent).toBe('x')
  })
})
