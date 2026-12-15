// securityLevel must stay strict: it stops a diagram carrying script into the drawing.
export const MERMAID_CONFIG = {
  startOnLoad: false,
  securityLevel: 'strict',
  suppressErrorRendering: true,
  flowchart: { htmlLabels: false }
} as const
