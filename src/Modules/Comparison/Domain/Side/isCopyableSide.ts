// Whether a side holds text a reader could copy. A workbook holds a grid
// and a streamed file only a path, so neither does, which is what keeps
// the copy control off them.
export function isCopyableSide(file: unknown): boolean {
  const content: unknown =
    typeof file === 'object' && file !== null ? Reflect.get(file, 'content') : null
  return typeof content === 'string' && content !== ''
}
