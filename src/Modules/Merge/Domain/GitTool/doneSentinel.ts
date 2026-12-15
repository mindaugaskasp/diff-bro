// The file the merge launcher watches. The merged file's own size and time
// are not enough: a resolution that writes the same bytes back changes
// neither. This appears exactly once, whatever the resolution was.
export function doneSentinel(merged: string): string {
  return `${merged}.diffbro-merge-done`
}
