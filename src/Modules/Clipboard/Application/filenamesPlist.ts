const ESCAPES: ReadonlyMap<string, string> = new Map([
  ['&', '&amp;'],
  ['<', '&lt;'],
  ['>', '&gt;'],
  ['"', '&quot;'],
  ["'", '&apos;']
])

// The ampersand leads, so an entity written here is never escaped again.
const escapeXml = (text: string): string =>
  [...ESCAPES].reduce((escaped, [raw, entity]) => escaped.replaceAll(raw, entity), text)

// macOS NSFilenamesPboardType, as an XML plist: the pasteboard takes it on
// write, and only reading has to cope with the binary form.
export function filenamesPlist(paths: readonly string[]): Buffer {
  const entries = paths.map((path) => `\t<string>${escapeXml(path)}</string>`).join('\n')
  return Buffer.from(
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
      `<plist version="1.0">\n<array>\n${entries}\n</array>\n</plist>\n`,
    'utf8'
  )
}
