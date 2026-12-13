import type { ParsedConflicts } from './ConflictSegment'

// Each side as it would read with every conflict answered that way, so the
// panes show whole files. Used only when git's index cannot give them. The
// raw lines are joined as they are: re-joining trimmed ones would drop the
// file's last newline and rewrite its endings.
export function sidesFromConflicts(parsed: ParsedConflicts | null): {
  ours: string
  theirs: string
} {
  const side = (key: 'oursRaw' | 'theirsRaw'): string =>
    (parsed?.segments ?? [])
      .flatMap((segment) => (segment.kind === 'stable' ? segment.raw : segment[key]))
      .join('')
  return { ours: side('oursRaw'), theirs: side('theirsRaw') }
}
