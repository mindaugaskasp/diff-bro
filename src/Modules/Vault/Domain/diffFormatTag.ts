const FORMATS: ReadonlyMap<string, string | null> = new Map([
  ['yml', 'yaml'],
  ['htm', 'html'],
  ['md', 'markdown'],
  ['xlsx', 'excel'],
  ['txt', null],
  ['text', null]
])

const nameOf = (file: unknown): unknown =>
  typeof file === 'object' && file !== null ? Reflect.get(file, 'name') : null

function extensionOf(file: unknown): string | null {
  const name = nameOf(file)
  if (typeof name !== 'string') return null
  return /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? null
}

function fileExtension(payload: object): string | null {
  return extensionOf(Reflect.get(payload, 'left')) ?? extensionOf(Reflect.get(payload, 'right'))
}

// The format a row's icon is drawn from: the compared files' extension, the
// left one first. Plain text has none.
export function diffFormatTag(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null
  const extension = fileExtension(payload)
  if (extension === null) return null
  return FORMATS.has(extension) ? (FORMATS.get(extension) ?? null) : extension
}
