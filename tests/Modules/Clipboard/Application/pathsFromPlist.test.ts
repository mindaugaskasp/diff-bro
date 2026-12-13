import { describe, expect, it } from 'vitest'
import { filenamesPlist } from '../../../../src/Modules/Clipboard/Application/filenamesPlist'
import { pathsFromPlist } from '../../../../src/Modules/Clipboard/Application/pathsFromPlist'

const plistOf = (entry: string): string => `<plist><array><string>${entry}</string></array></plist>`

describe('pathsFromPlist', () => {
  it('reads each of the five entities back as its character', () => {
    expect(pathsFromPlist(plistOf('/a&amp;b&lt;c&gt;d&quot;e&apos;f'))).toEqual([`/a&b<c>d"e'f`])
  })

  it('reads an escaped entity once, as the text of that entity', () => {
    expect(pathsFromPlist(plistOf('/a&amp;lt;b&amp;amp;c'))).toEqual(['/a&lt;b&amp;c'])
  })

  it('round-trips a name holding every XML character through the written plist', () => {
    const name = `/tmp/&lt; "quoted" & 'single' <a>.txt`
    expect(pathsFromPlist(filenamesPlist([name]).toString('utf8'))).toEqual([name])
  })
})
