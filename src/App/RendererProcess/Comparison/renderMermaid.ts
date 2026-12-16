import {
  MERMAID_CONFIG,
  mermaidThemeFor,
  nextDiagramId,
  stripMermaidFence
} from '../../../Modules/Comparison/renderer'
import { withMermaid } from './withMermaid'

// Mermaid measures against a node in the document. Its default, the body,
// stretched the page and flashed a scrollbar; this one is out of the flow.
function measuringHolder(): HTMLElement {
  const holder = document.createElement('div')
  holder.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none'
  document.body.append(holder)
  return holder
}

// A Mermaid source as an SVG, in the light or dark mode asked for; it
// rejects with Mermaid's own fault for a source that does not parse.
export async function renderMermaid(code: string, mode: string): Promise<string> {
  return withMermaid(async (mermaid) => {
    // Set up again for each drawing, so a change of mode takes effect. The
    // security level stays strict: see MERMAID_CONFIG.
    mermaid.initialize({ ...MERMAID_CONFIG, theme: mermaidThemeFor(mode) })
    const holder = measuringHolder()
    try {
      const drawn = await mermaid.render(nextDiagramId(), stripMermaidFence(code).trim(), holder)
      return drawn.svg
    } finally {
      holder.remove()
    }
  })
}
