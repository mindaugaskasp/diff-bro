// What the export's save dialog suggests, decided in main: the renderer
// names a format and a display name, never an extension it can pick.
const FORMATS: ReadonlyMap<string, { readonly ext: string | null; readonly titleKey: string }> =
  new Map([
    ['html', { ext: 'html', titleKey: 'export.html' }],
    ['csv', { ext: 'csv', titleKey: 'export.csv' }],
    ['text', { ext: null, titleKey: 'export.text' }]
  ])

// The snippet syntaxes' extensions; anything else is saved as .txt.
const TEXT_EXTENSIONS = new Set(
  'txt md json yml yaml sql py sh php js ts xml html css go rs java mmd'.split(' ')
)

const nameOf = (name: unknown): string =>
  typeof name === 'number' ? String(name) : typeof name === 'string' ? name : ''

const safeName = (name: unknown, fallback: string): string =>
  (nameOf(name) || fallback).replaceAll(/[\\/:*?"<>|]/g, '-')

const textExtOf = (found: string | undefined): string =>
  found !== undefined && TEXT_EXTENSIONS.has(found.toLowerCase()) ? found.toLowerCase() : 'txt'

function textTarget(name: unknown): { stem: string; ext: string } {
  const safe = safeName(name, 'snippet')
  const match = /^(.+)\.([A-Za-z0-9]+)$/.exec(safe)
  return { stem: match?.[1] ?? safe, ext: textExtOf(match?.[2]) }
}

export function exportTarget(
  format: unknown,
  name: unknown
): {
  defaultPath: string
  filters: { name: string; extensions: string[] }[]
  titleKey: string
} | null {
  const spec = typeof format === 'string' ? FORMATS.get(format) : undefined
  if (!spec) return null
  const { stem, ext } = spec.ext
    ? { stem: safeName(name, 'diff'), ext: spec.ext }
    : textTarget(name)
  return {
    defaultPath: `${stem}.${ext}`,
    filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
    titleKey: spec.titleKey
  }
}
