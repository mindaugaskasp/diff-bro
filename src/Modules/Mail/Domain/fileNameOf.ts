// The last segment of a path, by either separator.
export function fileNameOf(path: string): string {
  return path.split(/[\\/]/).at(-1) ?? ''
}
