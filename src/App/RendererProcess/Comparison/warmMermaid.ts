import { loadMermaid } from './loadMermaid'

// Loads Mermaid before anything needs it, so the first diagram does not
// stop the app while the chunk arrives. The mark is the only trace: a
// module loaded off disk leaves no resource timing.
export async function warmMermaid(): Promise<void> {
  try {
    await loadMermaid()
    performance.mark('mermaid-ready')
  } catch {
    // Drawing a diagram will say why.
  }
}
