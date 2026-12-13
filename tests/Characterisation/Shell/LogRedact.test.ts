import { describe, expect, it } from 'vitest'
import { redactHome, redactSensitive } from './mainSubject'

const scrub = (text: string, homeDir = '/Users/jane'): string => redactSensitive(text, { homeDir })

const DOCUMENT_EXTENSIONS = [
  'xlsx',
  'csv',
  'tsv',
  'json',
  'jsonc',
  'yaml',
  'yml',
  'xml',
  'svg',
  'md',
  'mdx',
  'txt',
  'diffbro',
  'diffbrokey'
]

const MORE_DOCUMENT_EXTENSIONS = [
  'json5',
  'xsd',
  'xsl',
  'plist',
  'markdown',
  'mmd',
  'mermaid',
  'text'
]

describe('redactHome', () => {
  it('replaces every occurrence of the home path with ~', () => {
    const text = '/Users/jane/Docs/a.bin and /Users/jane/b'
    expect(redactHome(text, '/Users/jane')).toBe('~/Docs/a.bin and ~/b')
  })

  it('is a no-op without a home dir', () => {
    expect(redactHome('untouched', '')).toBe('untouched')
    expect(redactHome('untouched', undefined)).toBe('untouched')
  })

  it('reads the home dir literally, never as a pattern', () => {
    expect(redactHome('/Users/jaXne/a', '/Users/ja.ne')).toBe('/Users/jaXne/a')
  })

  it('folds a Windows home dir', () => {
    expect(redactHome(String.raw`C:\Users\jane\a.bin`, String.raw`C:\Users\jane`)).toBe(
      String.raw`~\a.bin`
    )
  })
})

describe('redactSensitive — document paths', () => {
  it('drops the directories and the filename stem, keeping the extension', () => {
    expect(scrub('failed to parse /Users/jane/Clients/Acme/payroll-q3.xlsx')).toBe(
      'failed to parse ~/…/<file>.xlsx'
    )
  })

  it('collapses a path outside the home dir too', () => {
    expect(scrub('/Volumes/Acme Work/2026 merger/targets.csv')).toBe('/…/<file>.csv')
  })

  it('collapses a Windows path, keeping the drive', () => {
    expect(scrub(String.raw`C:\Users\bob\Desktop\Payroll.XLSX`)).toBe(String.raw`C:\…\<file>.XLSX`)
  })

  it('redacts a bare filename with no directory', () => {
    expect(scrub('cannot open severance-agreement.docx')).toBe(
      'cannot open severance-agreement.docx'
    )
    expect(scrub('cannot open severance-agreement.json')).toBe('cannot open <file>.json')
  })

  it('covers every format the app opens, plus its own file types', () => {
    for (const ext of DOCUMENT_EXTENSIONS) {
      expect(scrub(`~/secret-project/notes.${ext}`)).toBe(`~/…/<file>.${ext}`)
    }
  })

  it('keeps the root separator for a file with no directory above it', () => {
    expect(scrub('/scratch.csv')).toBe('/<file>.csv')
  })

  it('leaves stack-trace source paths intact so a trace stays useful', () => {
    const stack = 'Error: boom\n    at parse (/Applications/Diff Bro.app/out/main/index.js:42:9)'
    expect(scrub(stack)).toBe(stack)
  })

  it('survives a path inside parentheses without eating the punctuation', () => {
    expect(scrub('at load (/Users/jane/data/in.csv:1:1)')).toBe('at load (~/…/<file>.csv:1:1)')
  })
})

describe('redactSensitive — more document paths', () => {
  it('covers the remaining document extensions', () => {
    for (const ext of MORE_DOCUMENT_EXTENSIONS) {
      expect(scrub(`/srv/x/notes.${ext}`)).toBe(`/…/<file>.${ext}`)
    }
  })

  it('takes the longest extension, so .diffbrokey is not read as .diffbro', () => {
    expect(scrub('a.diffbrokey')).toBe('<file>.diffbrokey')
  })

  it('redacts a bare file in any casing, and one with a suffix after its extension', () => {
    expect(scrub('report.TXT')).toBe('<file>.TXT')
    expect(scrub('notes.json.bak')).toBe('<file>.json.bak')
  })

  it('collapses a path under another account’s home whole', () => {
    expect(scrub('/home/bob/report.csv')).toBe('/…/<file>.csv')
  })

  it('collapses Windows paths with spaces and a drive with no folder', () => {
    expect(scrub(String.raw`D:\Data Files\q3 plan.xlsx done`)).toBe(
      String.raw`D:\…\<file>.xlsx done`
    )
    expect(scrub(String.raw`C:\x.csv`)).toBe(String.raw`C:\…\<file>.csv`)
  })

  it('keeps the first folder of a relative path', () => {
    expect(scrub('a/b/c.json')).toBe('a/…/<file>.json')
    expect(scrub(String.raw`path\to\x.md`)).toBe(String.raw`path\…\<file>.md`)
  })

  it('collapses a document behind a file or ftp URL', () => {
    expect(scrub('ftp://host/path/file.txt')).toBe('ftp://…/<file>.txt')
    expect(scrub('file:///Users/bob/a.csv')).toBe('file:///…/<file>.csv')
  })

  it('leaves a path that is neither a document nor a home alone', () => {
    expect(scrub('/etc/passwd')).toBe('/etc/passwd')
    expect(scrub('secret at /Users/jane/.ssh/id_rsa')).toBe('secret at ~/.ssh/id_rsa')
  })
})

describe('redactSensitive — identity', () => {
  it('anonymises another account home on macOS, Linux and Windows', () => {
    expect(scrub('/Users/bob/Library/Caches')).toBe('/Users/<user>/Library/Caches')
    expect(scrub('/home/bob/.config')).toBe('/home/<user>/.config')
    expect(scrub(String.raw`C:\Users\bob\AppData`)).toBe(String.raw`C:\Users\<user>\AppData`)
  })

  it('anonymises a UNC host and share', () => {
    expect(scrub(String.raw`\\fileserver01\finance\q3`)).toBe(String.raw`\\<host>\<share>\q3`)
  })

  it('redacts email addresses', () => {
    expect(scrub('signed by jane.doe@acme-corp.com ok')).toBe('signed by <email> ok')
  })

  it('redacts IPv4 addresses', () => {
    expect(scrub('host 192.168.1.44 refused')).toBe('host <ip> refused')
  })
})

describe('redactSensitive — more identity', () => {
  it('folds the home dir itself to ~', () => {
    expect(scrub('/Users/jane')).toBe('~')
  })

  it('anonymises a Windows account under any drive casing', () => {
    expect(scrub(String.raw`d:\users\bob\x`)).toBe(String.raw`d:\users\<user>\x`)
  })

  it('anonymises a home mid-sentence but not a path missing its root', () => {
    expect(scrub('x /home/alice/y')).toBe('x /home/<user>/y')
    expect(scrub('Users/bob')).toBe('Users/bob')
  })

  it('redacts a sub-addressed, multi-level email but not a host-less @', () => {
    expect(scrub('a+b@sub.example.co.uk')).toBe('<email>')
    expect(scrub('x@y')).toBe('x@y')
  })

  it('redacts any dotted quad, valid or not, and leaves a three-part version', () => {
    expect(scrub('1.2.3.4')).toBe('<ip>')
    expect(scrub('999.999.999.999')).toBe('<ip>')
    expect(scrub('v1.2.3')).toBe('v1.2.3')
  })

  it('leaves an IPv6 address as written', () => {
    expect(scrub('::1')).toBe('::1')
    expect(scrub('fe80::1')).toBe('fe80::1')
  })

  it('anonymises a UNC path whose last part is a document', () => {
    expect(scrub(String.raw`\\srv\share\a.csv`)).toBe(String.raw`\\<host>\<share>`)
  })
})

describe('redactSensitive — secrets and URLs', () => {
  it('keeps a URL origin but drops the path, query and fragment', () => {
    expect(scrub('opened https://claude.ai/chat/abc?token=s3cret#x')).toBe(
      'opened https://claude.ai/<path>'
    )
  })

  it('redacts a long hex run (fingerprints, digests) but reports its length', () => {
    expect(scrub(`fp ${'a1b2c3d4'.repeat(8)} bad`)).toBe('fp <hex:64> bad')
  })

  it('redacts a long base64-ish run', () => {
    const blob = 'QUJDRGVmZ2hpSktMbW5vcFFSU3R1dld4eXoxMjM0NTY3ODkw'
    expect(scrub(`key ${blob} bad`)).toBe(`key <b64:${String(blob.length)}> bad`)
  })

  it('leaves short hex and ordinary words alone', () => {
    expect(scrub('code deadbeef at chunk index-a1b2c3d4.js')).toBe(
      'code deadbeef at chunk index-a1b2c3d4.js'
    )
  })

  it('does not mistake a long lowercase path segment for base64', () => {
    const text = '/opt/homebrew/lib/node_modules/some/deeply/nested/module/entry.js'
    expect(scrub(text)).toBe(text)
  })
})

describe('redactSensitive — the edges of the secret rules', () => {
  it('keeps the scheme as written and redacts an address host', () => {
    expect(scrub('HTTPS://Example.com/x')).toBe('HTTPS://Example.com/<path>')
    expect(scrub('http://10.0.0.1:8080/a')).toBe('http://<ip>:8080/<path>')
  })

  it('keeps a query or fragment that follows the host with no path', () => {
    expect(scrub('opened https://x.com?token=s3cret')).toBe(
      'opened https://x.com?token=s3cret/<path>'
    )
    expect(scrub('opened https://x.com#k=s3cret')).toBe('opened https://x.com#k=s3cret/<path>')
  })

  it('redacts hex from 32 characters on', () => {
    expect(scrub(`x ${'a'.repeat(31)} y`)).toBe(`x ${'a'.repeat(31)} y`)
    expect(scrub(`x ${'a'.repeat(32)} y`)).toBe('x <hex:32> y')
  })

  it('redacts base64 from 40 characters on, and only with a digit and a capital', () => {
    expect(scrub(`k Q9${'z'.repeat(37)} z`)).toBe(`k Q9${'z'.repeat(37)} z`)
    expect(scrub(`k Q9${'z'.repeat(38)} z`)).toBe('k <b64:40> z')
    expect(scrub(`k q9${'z'.repeat(50)} z`)).toBe(`k q9${'z'.repeat(50)} z`)
    expect(scrub(`k QZ${'z'.repeat(50)} z`)).toBe(`k QZ${'z'.repeat(50)} z`)
  })

  it('takes padding and a joined key into the base64 run', () => {
    expect(scrub(`tok Q9${'z'.repeat(38)}== z`)).toBe('tok <b64:42> z')
    expect(scrub(`tok=Q9${'z'.repeat(38)}`)).toBe('<b64:44>')
    expect(scrub(`k Q9${'z'.repeat(38)}/x`)).toBe('k <b64:40>/x')
  })

  it('leaves a short token alone', () => {
    expect(scrub('token=abc123SECRET')).toBe('token=abc123SECRET')
  })
})

describe('redactSensitive — robustness', () => {
  it('handles empty and non-string input without throwing', () => {
    expect(scrub('')).toBe('')
    expect(redactSensitive(undefined, {})).toBe('')
    expect(redactSensitive(null, {})).toBe('')
  })

  it('works with no options at all', () => {
    expect(redactSensitive('plain text')).toBe('plain text')
  })

  it('is idempotent — re-running never re-redacts its own markers', () => {
    const once = scrub('/Users/jane/Docs/a.xlsx mailed to x@y.com from 10.0.0.1')
    expect(scrub(once)).toBe(once)
  })

  it('reads a non-string through its text', () => {
    expect(redactSensitive(42)).toBe('42')
    expect(redactSensitive({})).toBe('[object Object]')
  })
})
