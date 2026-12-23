// HTML stays allowed only inside a foreignObject label, which Mermaid's
// class and state diagrams still draw with.
const DRAWING = {
  USE_PROFILES: { svg: true, svgFilters: true, html: true },
  ADD_TAGS: ['foreignObject'],
  HTML_INTEGRATION_POINTS: { foreignobject: true }
}

// A drawing held to SVG before the page adopts it: no script, no handler and
// no javascript: link survives, whatever Mermaid let through. DOMPurify loads
// with the first drawing, beside Mermaid, and not with the window.
export async function sanitizedSvg(svg: string): Promise<string> {
  const { default: purifier } = await import('dompurify')
  return purifier.sanitize(svg, DRAWING)
}
