import DOMPurify from 'dompurify'

// HTML stays allowed only inside a foreignObject label, which Mermaid's
// class and state diagrams still draw with.
const DRAWING = {
  USE_PROFILES: { svg: true, svgFilters: true, html: true },
  ADD_TAGS: ['foreignObject'],
  HTML_INTEGRATION_POINTS: { foreignobject: true }
}

// A drawing held to SVG before the page adopts it: no script, no handler and
// no javascript: link survives, whatever Mermaid let through.
export function sanitizedSvg(svg: string): string {
  return DOMPurify.sanitize(svg, DRAWING)
}
