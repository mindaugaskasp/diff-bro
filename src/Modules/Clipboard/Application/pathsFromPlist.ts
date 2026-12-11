import { plistStrings } from './plistStrings'

const ENTITIES: ReadonlyMap<string, string> = new Map([
  ['&amp;', '&'],
  ['&lt;', '<'],
  ['&gt;', '>'],
  ['&quot;', '"'],
  ['&apos;', "'"]
])

const unescapeXml = (written: string): string =>
  written.replaceAll(/&(?:amp|lt|gt|quot|apos);/g, (entity) => ENTITIES.get(entity) ?? entity)

// macOS NSFilenamesPboardType as an XML plist of plain paths.
export function pathsFromPlist(xml: string): string[] {
  return plistStrings(xml)
    .map((written) => unescapeXml(written).trim())
    .filter((path) => path.startsWith('/'))
}
