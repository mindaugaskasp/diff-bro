import { describe, expect, it } from 'vitest'
import { patchFileName, safeName, snippetFile } from './subject'

describe('a staged file name', () => {
  // The display name is the user's text, so it becomes a file name; it is never trusted as one.
  it('flattens a traversal', () => {
    expect(safeName('../../.ssh/config')).toBe('ssh-config.txt')
    expect(safeName(String.raw`..\..\windows\system32`)).toBe('windows-system32.txt')
    expect(safeName('/etc/passwd')).toBe('etc-passwd.txt')
  })

  it('never leaves an extension that runs as its last one', () => {
    for (const name of ['payload.command', 'payload.exe', 'setup.bat', 'x.dylib', 'a.scpt']) {
      expect(safeName(name)).toBe(`${name}.txt`)
    }
    expect(safeName('run.SH')).toBe('run.sh')
    expect(safeName('page.html.exe')).toBe('page.html.exe.txt')
  })

  it('refuses a Windows device name', () => {
    expect(safeName('NUL')).toBe('diffbro.txt')
    expect(safeName('con.txt')).toBe('diffbro.txt')
    expect(safeName('LPT1')).toBe('diffbro.txt')
    expect(safeName('com9.json')).toBe('diffbro.json')
    expect(safeName('console.txt')).toBe('console.txt')
  })

  it('falls back and never answers with an empty name', () => {
    for (const nothing of ['', '///', '...', '   ', null, undefined]) {
      expect(safeName(nothing)).toBe('diffbro.txt')
    }
    expect(safeName('.json')).toBe('json.txt')
  })

  it('replaces control characters and what a file system refuses', () => {
    expect(safeName('a\u0000b\u001fc\u007f.txt')).toBe('a-b-c.txt')
    expect(safeName('why not? #1 (final).txt')).toBe('why not- #1 (final).txt')
    expect(safeName('a<b>c:d"e|f*g.md')).toBe('a-b-c-d-e-f-g.md')
  })

  it('keeps an ordinary name and its extension', () => {
    expect(safeName('config-v2.json')).toBe('config-v2.json')
    expect(safeName('3f9c1ab27de40852.diffbro')).toBe('3f9c1ab27de40852.diffbro')
    expect(safeName('  padded.md  ')).toBe('padded.md')
    expect(safeName(42)).toBe('42.txt')
  })

  it('keeps letters in any script', () => {
    expect(safeName('файл.txt')).toBe('файл.txt')
    expect(safeName('Rūta ir Ąžuolas.md')).toBe('Rūta ir Ąžuolas.md')
    expect(safeName('日本語.json')).toBe('日本語.json')
  })

  it('caps a long name at 120 characters before its extension', () => {
    expect(safeName(`${'a'.repeat(500)}.json`)).toBe(`${'a'.repeat(120)}.json`)
    expect(safeName('b'.repeat(121))).toBe(`${'b'.repeat(120)}.txt`)
  })

  it('leaves interior dots alone', () => {
    expect(safeName('release.notes.for.the.whole.quarter')).toBe(
      'release.notes.for.the.whole.quarter.txt'
    )
    expect(safeName('config.v2.json')).toBe('config.v2.json')
    expect(safeName('-.lead.and.trail.-.md')).toBe('lead.and.trail.md')
  })
})

describe('a snippet as a file', () => {
  // A staged file is plaintext on disk, which is what secret promises not to be.
  it('refuses a secret snippet', () => {
    expect(snippetFile({ name: 'token', content: 'sk-live-x', isSecret: true })).toEqual({
      kind: 'refused',
      code: 'secret'
    })
  })

  it('refuses an empty snippet and no snippet', () => {
    expect(snippetFile({ name: 'a', content: '' })).toEqual({ kind: 'refused', code: 'empty' })
    expect(snippetFile({ name: 'a' })).toEqual({ kind: 'refused', code: 'empty' })
    expect(snippetFile(null)).toEqual({ kind: 'refused', code: 'nothing' })
  })

  it('refuses a secret one before it looks at the content', () => {
    expect(snippetFile({ name: 'a', content: '', isSecret: true })).toEqual({
      kind: 'refused',
      code: 'secret'
    })
  })

  it('is named from the title with the extension of its language', () => {
    expect(snippetFile({ name: 'API notes', content: 'x', lang: 'markdown' })).toEqual({
      kind: 'file',
      name: 'API-notes.md',
      content: 'x'
    })
  })

  it.each([
    ['markdown', 'md'],
    ['yaml', 'yml'],
    ['javascript', 'js'],
    ['typescript', 'ts'],
    ['python', 'py'],
    ['shell', 'sh'],
    ['curl', 'sh'],
    ['plaintext', 'txt'],
    ['mermaid', 'mmd'],
    ['json', 'json'],
    ['sql', 'sql'],
    ['toString', 'toString']
  ])('gives %s the extension %s', (lang, extension) => {
    const file = snippetFile({ name: 'a', content: 'x', lang })
    expect(file).toMatchObject({ name: `a.${extension}` })
  })

  it('falls back to .txt with no language, and to a name with no title', () => {
    expect(snippetFile({ name: 'a', content: 'x' })).toMatchObject({ name: 'a.txt' })
    expect(snippetFile({ name: 'a', content: 'x', lang: '' })).toMatchObject({ name: 'a.txt' })
    expect(snippetFile({ content: 'x' })).toMatchObject({ name: 'snippet.txt' })
    expect(snippetFile({ name: '///', content: 'x' })).toMatchObject({ name: 'snippet.txt' })
  })

  it('flattens a title that looks like a path', () => {
    expect(snippetFile({ name: '../../.ssh/config', content: 'x' })).toMatchObject({
      name: 'ssh-config.txt'
    })
  })

  it('drops an extension already in the title and never doubles it', () => {
    expect(snippetFile({ name: 'notes.md', content: 'x', lang: 'markdown' })).toMatchObject({
      name: 'notes.md'
    })
    expect(snippetFile({ name: 'v1.2.notes', content: 'x' })).toMatchObject({ name: 'v1.2.txt' })
  })

  it('caps the stem at 60 characters', () => {
    expect(snippetFile({ name: 'n'.repeat(90), content: 'x' })).toMatchObject({
      name: `${'n'.repeat(60)}.txt`
    })
  })
})

describe("a comparison's patch as a file", () => {
  it('is named after the left side, with .patch', () => {
    expect(patchFileName('config-v1.json')).toBe('config-v1.patch')
    expect(patchFileName('Left side')).toBe('Left-side.patch')
  })

  it('cannot be a path', () => {
    expect(patchFileName('../../etc/passwd')).toBe('etc-passwd.patch')
  })

  it('falls back when the side has no usable name', () => {
    expect(patchFileName('///')).toBe('diff.patch')
    expect(patchFileName('')).toBe('diff.patch')
    expect(patchFileName(undefined)).toBe('diff.patch')
  })
})
