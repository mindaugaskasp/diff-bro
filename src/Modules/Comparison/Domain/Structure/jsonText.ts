// A leaf as JSON writes it. JSON has no text for what it cannot hold, such
// as undefined.
export function jsonText(leaf: unknown): string | undefined {
  return JSON.stringify(leaf)
}
