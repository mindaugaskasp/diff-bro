import type mermaidModule from 'mermaid'
import { MERMAID_CONFIG } from '../../../Modules/Comparison/renderer'

type Mermaid = typeof mermaidModule

let loading: Promise<Mermaid> | null = null

// Mermaid is large, so it is its own chunk, loaded when a diagram is first
// drawn and once. It is set up strictly as soon as it is there.
export async function loadMermaid(): Promise<Mermaid> {
  loading ??= import('mermaid').then(({ default: mermaid }) => {
    mermaid.initialize(MERMAID_CONFIG)
    return mermaid
  })
  return loading
}
