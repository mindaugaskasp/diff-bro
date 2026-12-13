import { describe, expect, it } from 'vitest'
import { type ExportSuggestion, exportTarget } from './mainSubject'

function suggestionFor(format: unknown, name: unknown): ExportSuggestion {
  const suggestion = exportTarget(format, name)
  if (suggestion === null) throw new Error(`no suggestion for ${String(format)}`)
  return suggestion
}

const pathFor = (format: unknown, name: unknown): string => suggestionFor(format, name).defaultPath

describe('the diff export’s suggestion', () => {
  it('names an HTML export with .html', () => {
    expect(pathFor('html', 'a-vs-b')).toBe('a-vs-b.html')
  })

  it('names a CSV export with .csv and filters for it', () => {
    const suggestion = suggestionFor('csv', 'changes')
    expect(suggestion.defaultPath).toBe('changes.csv')
    expect(suggestion.filters).toEqual([{ name: 'CSV', extensions: ['csv'] }])
  })

  it('refuses a format that is not on the list', () => {
    for (const format of ['exe', 'sh', '', undefined, 'constructor', '__proto__']) {
      expect(exportTarget(format, 'n')).toBeNull()
    }
  })

  it('strips path separators out of the suggested name', () => {
    expect(pathFor('csv', '../../etc/passwd')).toBe('..-..-etc-passwd.csv')
  })
})

describe('the text format (Save snippet as file)', () => {
  it('keeps an allowlisted text extension from the suggested name', () => {
    const suggestion = suggestionFor('text', 'config.yml')
    expect(suggestion.defaultPath).toBe('config.yml')
    expect(suggestion.filters).toEqual([{ name: 'YML', extensions: ['yml'] }])
  })

  it('falls back to .txt for anything off the list, so a renderer cannot pick an executable one', () => {
    for (const name of ['run.exe', 'evil.bat', 'x.app', 'noext', 'a.c0mmand']) {
      expect(pathFor('text', name)).toMatch(/\.txt$/)
    }
  })

  it('strips path separators', () => {
    expect(pathFor('text', '../../etc/notes.md')).toBe('..-..-etc-notes.md')
  })
})

describe('the suggestion — the edges', () => {
  it('names the dialog through a catalogue key per format', () => {
    expect(suggestionFor('html', 'x').titleKey).toBe('export.html')
    expect(suggestionFor('csv', 'x').titleKey).toBe('export.csv')
    expect(suggestionFor('text', 'x').titleKey).toBe('export.text')
  })

  it('refuses every other key, an inherited one or a cased one', () => {
    for (const format of ['toString', 'hasOwnProperty', 'HTML', 'Text', 42, null, {}]) {
      expect(exportTarget(format, 'x')).toBeNull()
    }
  })

  it('falls back to diff and snippet for a missing name', () => {
    expect(pathFor('html', '')).toBe('diff.html')
    expect(pathFor('csv', undefined)).toBe('diff.csv')
    expect(pathFor('text', '')).toBe('snippet.txt')
    expect(pathFor('text', null)).toBe('snippet.txt')
  })

  it('appends the diff extension to whatever the name already ends in', () => {
    expect(pathFor('html', 'x.exe')).toBe('x.exe.html')
    expect(pathFor('csv', 42)).toBe('42.csv')
  })

  it('replaces every character a file name cannot hold', () => {
    expect(pathFor('csv', 'a:b*c?d"e<f>g|h')).toBe('a-b-c-d-e-f-g-h.csv')
    expect(pathFor('text', String.raw`a\b/c`)).toBe('a-b-c.txt')
  })
})

describe('the text suggestion — the edges', () => {
  it('lowercases an allowlisted extension', () => {
    expect(suggestionFor('text', 'A.YML')).toEqual({
      defaultPath: 'A.yml',
      filters: [{ name: 'YML', extensions: ['yml'] }],
      titleKey: 'export.text'
    })
    expect(pathFor('text', 'x.MMD')).toBe('x.mmd')
  })

  it('keeps every snippet syntax’s extension', () => {
    const kept = 'txt md json yml yaml sql py sh php js ts xml html css go rs java mmd'.split(' ')
    for (const ext of kept) expect(pathFor('text', `a.${ext}`)).toBe(`a.${ext}`)
  })

  it('swaps an off-list extension for .txt rather than adding to it', () => {
    expect(pathFor('text', 'run.exe')).toBe('run.txt')
    expect(pathFor('text', 'archive.tar.gz')).toBe('archive.tar.txt')
  })

  it('adds .txt to a dot-file and a trailing dot', () => {
    expect(pathFor('text', '.md')).toBe('.md.txt')
    expect(pathFor('text', 'notes.')).toBe('notes..txt')
  })
})
