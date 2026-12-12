// How Mermaid is set up wherever it parses or draws, so the two never
// disagree about how a source is read. The security level must stay
// strict: it is what stops a diagram from carrying script into the
// drawing. A fault is thrown and not drawn into the document, and labels
// are plain SVG text.
export const MERMAID_CONFIG = {
  startOnLoad: false,
  securityLevel: 'strict',
  suppressErrorRendering: true,
  flowchart: { htmlLabels: false }
} as const
