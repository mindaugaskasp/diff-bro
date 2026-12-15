// Mermaid draws a hexagon with {{label}}, so there the braces are the
// diagram.
export function canFill(language: string): boolean {
  return language !== 'mermaid'
}
