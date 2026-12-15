const FALLBACK = 'Could not read this diagram.'

const messageOf = (fault: unknown): unknown =>
  typeof fault === 'object' && fault !== null ? (Reflect.get(fault, 'message') ?? fault) : fault

// Why Mermaid could not read a source, short enough to show.
export function diagramFault(fault: unknown, fallback = FALLBACK): string {
  const told = String(messageOf(fault))
    .replace(/^error:\s*/iu, '')
    .trim()
    .slice(0, 400)
  return told === '' ? fallback : told
}
