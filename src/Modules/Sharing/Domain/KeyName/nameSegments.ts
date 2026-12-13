const segmenter = new Intl.Segmenter()

// A name's characters as a reader counts them.
export function nameSegments(name: string): string[] {
  return Array.from(segmenter.segment(name), (part) => part.segment)
}
