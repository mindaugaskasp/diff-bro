// The text of each <string> in an XML plist, as written and trimmed.
export function plistStrings(xml: string): string[] {
  return [...xml.matchAll(/<string>([\s\S]*?)<\/string>/g)].map(([, written = '']) =>
    written.trim()
  )
}
