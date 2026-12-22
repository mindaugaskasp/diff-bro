import { describe, expect, it } from 'vitest'
import {
  type Flavour,
  type FlavourSource,
  WIN_CLIP_PATH_ENV,
  clipboardFilePaths,
  fileFlavours,
  fileGroupDescriptor,
  filenamesPlist,
  gnomeCopiedFiles,
  hdrop,
  pathsFromBinaryPlist,
  pathsFromHdrop,
  pathsFromPlist,
  pathsFromUriList,
  uriList,
  windowsFileDropListCommand
} from './subject'

const NOTHING = Buffer.alloc(0)
// Past cItems, then past the fixed head of the first descriptor.
const NAME_AT = 76

const nameIn = (descriptor: Buffer): string =>
  descriptor.subarray(NAME_AT, NAME_AT + 520).toString('utf16le')

function flavourAt(flavours: readonly Flavour[], index: number): Flavour {
  const flavour = flavours[index]
  if (!flavour) throw new Error(`no flavour at ${String(index)}`)
  return flavour
}

function decodeCommand(): { command: string; args: string[]; script: string } {
  const { command, args } = windowsFileDropListCommand()
  const encoded = args[args.indexOf('-EncodedCommand') + 1] ?? ''
  return { command, args, script: Buffer.from(encoded, 'base64').toString('utf16le') }
}

// A DROPFILES header written by hand: the reader must not be checked against
// the writer under test alone.
function dropFiles(paths: readonly string[], isWide = true, offset = 20): Buffer {
  const head = Buffer.alloc(20)
  head.writeUInt32LE(offset, 0)
  head.writeUInt32LE(isWide ? 1 : 0, 16)
  return Buffer.concat([
    head,
    Buffer.from(`${paths.join('\0')}\0\0`, isWide ? 'utf16le' : 'latin1')
  ])
}

// Captured from a real macOS pasteboard: two files copied in Finder.
const MAC_BPLIST = Buffer.from(
  'YnBsaXN0MDCiAQJfEBcvdG1wL2NsaXBkaWFnL2FscGhhLnR4dF8QFi90bXAvY2xpcGRpYWcvYmV0YS50eHQICyUAAAAAAAABAQAAAAAAAAADAAAAAAAAAAAAAAAAAAAAPg==',
  'base64'
)
const MAC_PATHS = ['/tmp/clipdiag/alpha.txt', '/tmp/clipdiag/beta.txt']
const WINDOWS_PATHS = [String.raw`C:\Users\me\alpha.txt`, String.raw`C:\Users\me\beta.txt`]

function sourceOf(
  buffers: Readonly<Record<string, Buffer>>,
  texts: Readonly<Record<string, string>> = {}
): FlavourSource {
  return {
    bytesOf: (format) =>
      Promise.resolve(buffers[format] ?? Buffer.from(texts[format] ?? '', 'utf8'))
  }
}

describe('paths read from a uri-list', () => {
  it('ignores anything that is not a local file URL', () => {
    expect(pathsFromUriList('https://example.com/a.txt\nfile://evil.host/tmp/a')).toEqual([])
    expect(pathsFromUriList('ftp://x/a\njavascript:alert(1)\n/tmp/plain')).toEqual([])
    expect(pathsFromUriList('file:///tmp/%E0%A4%A')).toEqual([])
    expect(pathsFromUriList('file://relative')).toEqual([])
  })

  it('is empty for empty and missing input', () => {
    expect(pathsFromUriList('')).toEqual([])
    expect(pathsFromUriList(undefined)).toEqual([])
    expect(pathsFromUriList(null)).toEqual([])
  })

  it('reads one path per line, skipping comments and blanks', () => {
    expect(pathsFromUriList('file:///tmp/a.txt\r\nfile:///tmp/b.txt\r\n')).toEqual([
      '/tmp/a.txt',
      '/tmp/b.txt'
    ])
    expect(pathsFromUriList('# comment\n\n  \nfile:///tmp/a.txt\n')).toEqual(['/tmp/a.txt'])
  })

  it('decodes percent-escapes, takes localhost, and any case of the scheme', () => {
    expect(pathsFromUriList('file:///tmp/my%20file%20%E2%98%83.txt')).toEqual([
      '/tmp/my file ☃.txt'
    ])
    expect(pathsFromUriList('file://localhost/tmp/a.txt')).toEqual(['/tmp/a.txt'])
    expect(pathsFromUriList('FILE:///tmp/a.txt')).toEqual(['/tmp/a.txt'])
  })

  it('lets a drive letter lead a Windows path', () => {
    expect(pathsFromUriList('file:///C:/tmp/a.txt')).toEqual(['C:/tmp/a.txt'])
  })
})

describe('paths read from a macOS plist', () => {
  it('ignores relative and empty entries', () => {
    expect(pathsFromPlist('<string>not/absolute</string><string></string>')).toEqual([])
    expect(pathsFromPlist('')).toEqual([])
    expect(pathsFromPlist(undefined)).toEqual([])
  })

  it('reads each string, across lines, with its entities', () => {
    expect(
      pathsFromPlist(
        '<array>\n<string>/Users/me/a.txt</string><string>\n/Users/me/b.txt\n</string></array>'
      )
    ).toEqual(['/Users/me/a.txt', '/Users/me/b.txt'])
    expect(
      pathsFromPlist('<string>/tmp/a &amp; &lt;b&gt; &quot;c&quot; &apos;d&apos;.txt</string>')
    ).toEqual(['/tmp/a & <b> "c" \'d\'.txt'])
  })

  it('refuses a binary plist that is not one, or is cut short', () => {
    expect(pathsFromBinaryPlist(null)).toEqual([])
    expect(pathsFromBinaryPlist(NOTHING)).toEqual([])
    expect(pathsFromBinaryPlist(Buffer.from('<?xml version="1.0"?>'))).toEqual([])
    expect(pathsFromBinaryPlist(MAC_BPLIST.subarray(0, 20))).toEqual([])
  })

  // Pasteboard bytes are whatever another program put there.
  it('skips a string whose length cannot be read, and never throws', () => {
    const wideLength = Buffer.from('bplist00\u005f\u001f/tmp/a.txt', 'latin1')
    expect(pathsFromBinaryPlist(wideLength)).toEqual([])
    const cutLength = Buffer.from('bplist00\u005f\u0013ab', 'latin1')
    expect(pathsFromBinaryPlist(cutLength)).toEqual([])
    const noLength = Buffer.from('bplist00\u005f', 'latin1')
    expect(pathsFromBinaryPlist(noLength)).toEqual([])
  })

  it('reads every path out of the binary plist Finder writes', () => {
    expect(pathsFromBinaryPlist(MAC_BPLIST)).toEqual(MAC_PATHS)
  })

  it('reads a UTF-16 path, and one whose length is in a trailing integer', () => {
    const head = Buffer.from('bplist00\u00a1\u0001\u006f\u0010\u000a', 'latin1')
    const body = Buffer.from('/tmp/☃.txt', 'utf16le').swap16()
    expect(pathsFromBinaryPlist(Buffer.concat([head, body]))).toEqual(['/tmp/☃.txt'])
    const long = `/tmp/${'x'.repeat(40)}.txt`
    const ascii = Buffer.concat([
      Buffer.from('bplist00\u005f\u0010', 'latin1'),
      Buffer.from([long.length]),
      Buffer.from(long)
    ])
    expect(pathsFromBinaryPlist(ascii)).toEqual([long])
  })

  it('keeps only the strings that are absolute paths', () => {
    const plist = Buffer.concat([Buffer.from('bplist00\u0053abc\u0054/abc', 'latin1')])
    expect(pathsFromBinaryPlist(plist)).toEqual(['/abc'])
  })
})

describe('paths read from a Windows drop', () => {
  it('refuses a truncated or nonsense buffer and invents no path', () => {
    expect(pathsFromHdrop(null)).toEqual([])
    expect(pathsFromHdrop(Buffer.alloc(8))).toEqual([])
    expect(pathsFromHdrop(Buffer.alloc(19))).toEqual([])
    expect(pathsFromHdrop(dropFiles(WINDOWS_PATHS, true, 9999))).toEqual([])
    expect(pathsFromHdrop(dropFiles(WINDOWS_PATHS, true, 19))).toEqual([])
  })

  it('keeps only drive and UNC paths', () => {
    expect(
      pathsFromHdrop(dropFiles(['relative.txt', '/etc/passwd', String.raw`C:\ok.txt`]))
    ).toEqual([String.raw`C:\ok.txt`])
  })

  it('reads a wide list, an ANSI one, a UNC path and a unicode name', () => {
    expect(pathsFromHdrop(dropFiles(WINDOWS_PATHS))).toEqual(WINDOWS_PATHS)
    expect(pathsFromHdrop(dropFiles(WINDOWS_PATHS, false))).toEqual(WINDOWS_PATHS)
    const odd = [String.raw`\\server\share\a.txt`, String.raw`C:\tmp\☃.txt`, 'D:/forward/slash.txt']
    expect(pathsFromHdrop(dropFiles(odd))).toEqual(odd)
  })
})

describe('the files on a clipboard', () => {
  // Plain copied text must keep going to the paste flow.
  it('is empty when the clipboard holds only text, or throws on every read', async () => {
    await expect(
      clipboardFilePaths(sourceOf({}, { 'text/plain': 'a.txt\nb.txt' }))
    ).resolves.toEqual([])
    await expect(clipboardFilePaths(sourceOf({}))).resolves.toEqual([])
    const broken: FlavourSource = {
      bytesOf: () => Promise.reject(new Error('no such format'))
    }
    await expect(clipboardFilePaths(broken)).resolves.toEqual([])
  })

  it('prefers the uri-list', async () => {
    const uriLines = Buffer.from('file:///tmp/a.txt\nfile:///tmp/b.txt\n')
    await expect(
      clipboardFilePaths(sourceOf({ 'text/uri-list': uriLines, NSFilenamesPboardType: MAC_BPLIST }))
    ).resolves.toEqual(['/tmp/a.txt', '/tmp/b.txt'])
    await expect(
      clipboardFilePaths(sourceOf({}, { 'text/uri-list': 'file:///C:/Users/me/a.txt\r\n' }))
    ).resolves.toEqual(['C:/Users/me/a.txt'])
  })

  // macOS lists text/uri-list and serves nothing for it.
  it('falls past an empty flavour to the one holding the files', async () => {
    await expect(
      clipboardFilePaths(sourceOf({ NSFilenamesPboardType: MAC_BPLIST }))
    ).resolves.toEqual(MAC_PATHS)
    await expect(
      clipboardFilePaths(
        sourceOf({ NSFilenamesPboardType: Buffer.from('<string>/Users/me/a.txt</string>') })
      )
    ).resolves.toEqual(['/Users/me/a.txt'])
  })

  it('falls back to the Apple URL flavour, then to the single file URL', async () => {
    await expect(
      clipboardFilePaths(
        sourceOf({
          'Apple URL pasteboard type': Buffer.from(
            '<string>file:///tmp/a%20b.txt</string><string>https://x.test</string>'
          )
        })
      )
    ).resolves.toEqual(['/tmp/a b.txt'])
    await expect(
      clipboardFilePaths(sourceOf({}, { 'public.file-url': 'file:///tmp/a.txt' }))
    ).resolves.toEqual(['/tmp/a.txt'])
  })

  it('prefers a Windows drop over the single-path fallback', async () => {
    const single = Buffer.from('C:\\only.txt\0', 'utf16le')
    await expect(
      clipboardFilePaths(sourceOf({ CF_HDROP: dropFiles(WINDOWS_PATHS), FileNameW: single }))
    ).resolves.toEqual(WINDOWS_PATHS)
    await expect(clipboardFilePaths(sourceOf({ FileNameW: single }))).resolves.toEqual([
      'C:\\only.txt'
    ])
  })
})

describe('file flavours as they are written', () => {
  const paths = ['/Users/me/Diff Bro/3f9c1ab2.diffbro', '/tmp/plain.txt']
  const bytes = Buffer.from('hello')

  it('escapes XML so a crafted name cannot add an entry', () => {
    const crafted = ['/tmp/a</string><string>/etc/passwd & "x" \'y\'']
    expect(pathsFromPlist(filenamesPlist(crafted).toString('utf8'))).toEqual(crafted)
  })

  it('writes nothing for an empty or junk list, or a platform it does not know', () => {
    expect(fileFlavours({ paths: [], platform: 'darwin', bytes })).toEqual([])
    expect(fileFlavours({ paths: [null, '', undefined, 7], platform: 'darwin', bytes })).toEqual([])
    expect(fileFlavours({ paths: undefined, platform: 'darwin', bytes })).toEqual([])
    expect(fileFlavours({ paths: ['/x'], platform: 'sunos5' })).toEqual([])
    expect(fileFlavours({ paths: ['/x'], platform: 'aix' })).toEqual([])
  })

  it('round-trips every flavour through its reader', () => {
    expect(pathsFromPlist(filenamesPlist(paths).toString('utf8'))).toEqual(paths)
    expect(pathsFromUriList(uriList(paths))).toEqual(paths)
    expect(pathsFromHdrop(hdrop(WINDOWS_PATHS))).toEqual(WINDOWS_PATHS)
    const odd = ['/tmp/why not? #1 (final) Rūta.diffbro']
    expect(pathsFromUriList(uriList(odd))).toEqual(odd)
    expect(pathsFromPlist(filenamesPlist(odd).toString('utf8'))).toEqual(odd)
  })

  it('writes a plist with its header and one string to a line', () => {
    expect(filenamesPlist(['/a', '/b']).toString('utf8')).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
        '<plist version="1.0">\n<array>\n\t<string>/a</string>\n\t<string>/b</string>\n</array>\n</plist>\n'
    )
  })

  it('writes a wide drop that points past its header and ends in two nulls', () => {
    const drop = hdrop(['C:/tmp/a.txt'])
    expect(drop.readUInt32LE(0)).toBe(20)
    expect(drop.readUInt32LE(16)).toBe(1)
    expect(drop.subarray(4, 16).equals(Buffer.alloc(12))).toBe(true)
    expect(drop.subarray(20).toString('utf16le')).toBe('C:\\tmp\\a.txt\0\0')
  })

  it('writes a uri-list with CRLF and a GNOME list that leads with its operation', () => {
    expect(uriList(['/tmp/a b.txt', '/tmp/c#d?.txt'])).toBe(
      'file:///tmp/a%20b.txt\r\nfile:///tmp/c%23d%3F.txt'
    )
    expect(uriList(['C:/tmp/a.txt'])).toBe('file:///C%3A/tmp/a.txt')
    expect(gnomeCopiedFiles(['/tmp/a.txt', '/tmp/b.txt'])).toBe(
      'copy\nfile:///tmp/a.txt\nfile:///tmp/b.txt'
    )
  })

  it('writes the two macOS flavours, the second for the first file only', () => {
    const flavours = fileFlavours({ paths, platform: 'darwin', bytes })
    expect(flavours.map((flavour) => flavour.format)).toEqual([
      'NSFilenamesPboardType',
      'public.file-url'
    ])
    expect(flavours[0]?.buffer.equals(filenamesPlist(paths))).toBe(true)
    expect(flavours[1]?.buffer.toString('utf8')).toBe(
      'file:///Users/me/Diff%20Bro/3f9c1ab2.diffbro'
    )
  })

  it.each(['linux', 'freebsd', 'openbsd', 'netbsd', 'sunos'])(
    'writes both freedesktop flavours on %s',
    (platform) => {
      const flavours = fileFlavours({ paths: ['/tmp/a.txt'], platform })
      expect(flavours.map((flavour) => [flavour.format, flavour.buffer.toString('utf8')])).toEqual([
        ['text/uri-list', 'file:///tmp/a.txt'],
        ['x-special/gnome-copied-files', 'copy\nfile:///tmp/a.txt']
      ])
    }
  )
})

describe('the Windows reference layout', () => {
  const bytes = Buffer.from('hello')

  it('describes four flavours, with the file its own bytes and a copy, never a move', () => {
    const flavours = fileFlavours({
      paths: [String.raw`C:\Users\me\c-ab12\report.md`],
      platform: 'win32',
      bytes
    })
    expect(flavours.map((flavour) => flavour.format)).toEqual([
      'FileGroupDescriptorW',
      'FileContents',
      'Preferred DropEffect',
      'CF_HDROP'
    ])
    const descriptor = flavourAt(flavours, 0).buffer
    expect(nameIn(descriptor).split('\0')[0]).toBe('report.md')
    expect(descriptor.readUInt32LE(72)).toBe(5)
    expect(flavourAt(flavours, 1).buffer.equals(bytes)).toBe(true)
    expect(flavourAt(flavours, 2).buffer.equals(Buffer.from([1, 0, 0, 0]))).toBe(true)
    expect(pathsFromHdrop(flavourAt(flavours, 3).buffer)).toEqual([
      String.raw`C:\Users\me\c-ab12\report.md`
    ])
  })

  it('still answers the support question with no bytes in hand', () => {
    const flavours = fileFlavours({ paths: ['/x'], platform: 'win32' })
    expect(flavours).toHaveLength(4)
    expect(flavours[1]?.buffer).toHaveLength(0)
  })

  it('sizes the descriptor as FILEGROUPDESCRIPTORW and flags what it fills', () => {
    const descriptor = fileGroupDescriptor('note.txt', 0x1_0000_002a)
    expect(descriptor).toHaveLength(596)
    expect(descriptor.readUInt32LE(0)).toBe(1)
    expect(descriptor.readUInt32LE(4)).toBe(0x64)
    expect(descriptor.readUInt32LE(4 + 36)).toBe(0x80)
    expect(descriptor.readUInt32LE(4 + 64)).toBe(1)
    expect(descriptor.readUInt32LE(4 + 68)).toBe(0x2a)
  })

  it('stamps the write time as a FILETIME of now', () => {
    const before = Date.now()
    const descriptor = fileGroupDescriptor('note.txt', 1)
    const ticks =
      (BigInt(descriptor.readUInt32LE(4 + 60)) << 32n) | BigInt(descriptor.readUInt32LE(4 + 56))
    const stamped = Number(ticks / 10_000n) - 11_644_473_600_000
    expect(stamped).toBeGreaterThanOrEqual(before)
    expect(stamped).toBeLessThanOrEqual(Date.now())
  })

  it('writes the name as terminated UTF-16 and cuts one that would overrun', () => {
    const named = fileGroupDescriptor('Rūta.txt', 3)
    expect(nameIn(named).split('\0')[0]).toBe('Rūta.txt')
    const long = fileGroupDescriptor(`${'x'.repeat(400)}.txt`, 3)
    expect(long).toHaveLength(596)
    expect(nameIn(long)).toBe(`${'x'.repeat(259)}\0`)
  })
})

describe('the PowerShell hand-off', () => {
  // An injection here would run arbitrary PowerShell, so the script is a constant.
  it('reads the path from the environment and bakes none in', () => {
    const { script } = decodeCommand()
    expect(WIN_CLIP_PATH_ENV).toBe('DIFFBRO_CLIP_PATH')
    expect(script).toBe(
      [
        'Add-Type -AssemblyName System.Windows.Forms',
        '$paths = New-Object System.Collections.Specialized.StringCollection',
        '$paths.Add($env:DIFFBRO_CLIP_PATH) | Out-Null',
        '[System.Windows.Forms.Clipboard]::SetFileDropList($paths)'
      ].join('\n')
    )
  })

  it('runs powershell single-threaded, with no profile and no prompt', () => {
    const { command, args } = decodeCommand()
    expect(command).toBe(String.raw`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`)
    expect(args.slice(0, 4)).toEqual(['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand'])
    expect(args).toHaveLength(5)
  })
})
