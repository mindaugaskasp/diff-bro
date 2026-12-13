import { plistStrings } from './plistStrings'

const ENTITIES: ReadonlyMap<string, string> = new Map([
  ['&lt;', '<'],
  ['&gt;', '>'],
  ['&quot;', '"'],
  ['&apos;', "'"],
  ['&amp;', '&']
])

// The ampersand trails, so `&amp;lt;` reads as the text `&lt;`, never as `<`.
const unescapeXml = (written: string): string =>
  [...ENTITIES].reduce((text, [entity, raw]) => text.replaceAll(entity, raw), written)

// macOS NSFilenamesPboardType as an XML plist of plain paths.
export function pathsFromPlist(xml: string): string[] {
  return plistStrings(xml)
    .map((written) => unescapeXml(written).trim())
    .filter((path) => path.startsWith('/'))
}
