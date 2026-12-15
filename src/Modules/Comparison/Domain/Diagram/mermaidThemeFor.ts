// Which of Mermaid's two themes a mode is drawn in.
export function mermaidThemeFor(mode: unknown): 'default' | 'dark' {
  return mode === 'dark' ? 'dark' : 'default'
}
