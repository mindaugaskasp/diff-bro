// Whether a side can be read as a tree at all: it needs a structured
// format and text to read. A streamed side has no text, and a workbook
// holds a grid.
export function isTreeSide(file: unknown, kind: unknown): boolean {
  const content: unknown =
    typeof file === 'object' && file !== null ? Reflect.get(file, 'content') : null
  return Boolean(kind) && typeof content === 'string'
}
