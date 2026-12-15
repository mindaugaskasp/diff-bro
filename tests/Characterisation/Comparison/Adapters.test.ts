import { describe, expect, it } from 'vitest'
import {
  DIAGRAM_THEME_IDS,
  MERMAID_KEYWORDS,
  adapterFor,
  languageForName,
  openedFileDraft,
  streamedAdapter,
  textAdapter
} from './languageSubject'

const BIG = { path: '/big/app.log', name: 'app.log', size: 60 * 1024 * 1024, kind: 'streamed' }

const book = (sheets: unknown[]): object => ({ name: 'book.xlsx', kind: 'spreadsheet', sheets })

const languageOf = (name: string, content?: string): unknown =>
  textAdapter.comparableOf(content === undefined ? { name } : { name, content })['language']

const openedFile = (
  name: string,
  content = 'x'
): { path: string; name: string; content: string } => ({
  path: `/work/app/${name}`,
  name,
  content
})

const captureEntry = (page: number): string =>
  JSON.stringify({
    request: { url: `https://example.test/page/${page.toString()}` },
    response: {
      content: { mimeType: 'text/html', text: `<html><body><div class="a"><script src="x.js">` }
    }
  })

// JSON whose string values hold whole captured HTML pages, longer than the
// part of a text that is looked at to tell its language.
function harCapture(): string {
  const entries = Array.from({ length: 500 }, (_unused, page) => captureEntry(page)).join(',')
  return `{"log":{"version":"1.2","entries":[${entries}]}}`
}

describe('the language a file name names', () => {
  it('is read off the last extension, whatever its case', () => {
    expect(languageForName('a.ts')).toBe('typescript')
    expect(languageForName('B.PY')).toBe('python')
    expect(languageForName('c.tar.json')).toBe('json')
    expect(languageForName('App.vue')).toBe('html')
    expect(languageForName('pyproject.toml')).toBe('ini')
  })

  it('takes a capture, a source map and a web manifest for the JSON they are', () => {
    expect(['session.har', 'app.js.map', 'site.webmanifest'].map(languageForName)).toEqual([
      'json',
      'json',
      'json'
    ])
  })

  it('is none for a name with no extension it knows', () => {
    expect(['noext', 'weird.zzz', '', 'Makefile'].map(languageForName)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined
    ])
  })
})

describe('a text file', () => {
  it('is read by the adapter every file falls back to', () => {
    expect(adapterFor({ name: 'anything.xyz' })).toBe(textAdapter)
    expect(textAdapter.id).toBe('text')
    expect(textAdapter.isMatch(null)).toBe(true)
  })

  it('is compared as its text, in the language its name or its content says', () => {
    expect(textAdapter.comparableOf({ name: 'a.js', content: 'const x = 1' })).toEqual({
      kind: 'text',
      text: 'const x = 1',
      language: 'javascript'
    })
    expect(languageOf('Dockerfile', 'FROM node:20\nRUN npm ci')).toBe('dockerfile')
    expect(languageOf('Left (pasted)', '{"a": 1}')).toBe('json')
    expect(languageOf('script', '#!/bin/bash\necho hi')).toBe('shell')
  })

  it('goes by a known extension before its content, and is plain text with neither', () => {
    expect(languageOf('notes.md', '{"a": 1}')).toBe('markdown')
    expect(languageOf('weird.zzz', '')).toBe('plaintext')
    expect(languageOf('noext')).toBe('plaintext')
    expect(textAdapter.comparableOf({ name: 'noext' })['text']).toBeUndefined()
  })

  it('is not taken for the HTML a capture carries, by name or by content', () => {
    const capture = harCapture()
    expect(capture.length).toBeGreaterThan(50_000)
    expect(languageOf('session.har', capture)).toBe('json')
    expect(languageOf('capture', capture)).not.toBe('html')
  })

  it('is the same on disk when its content is', () => {
    expect(textAdapter.isSameContent({ content: 'a' }, { content: 'a' })).toBe(true)
    expect(textAdapter.isSameContent({ content: 'a' }, { content: 'b' })).toBe(false)
    expect(textAdapter.isSameContent(null, null)).toBe(true)
    expect(textAdapter.isSameContent({ content: 'a' }, null)).toBe(false)
  })
})

describe('a file too large to hold', () => {
  it('is read by its own adapter, ahead of the text one', () => {
    expect(adapterFor(BIG)).toBe(streamedAdapter)
    expect(streamedAdapter.id).toBe('streamed')
    expect(streamedAdapter.isMatch(BIG)).toBe(true)
    for (const file of [
      { name: 'a.txt', content: 'x' },
      { name: 'b.xlsx', kind: 'spreadsheet' },
      null
    ]) {
      expect(streamedAdapter.isMatch(file)).toBe(false)
    }
  })

  it('is compared by its path: there is no text to carry', () => {
    expect(streamedAdapter.comparableOf(BIG)).toEqual({
      kind: 'streamed',
      path: '/big/app.log',
      name: 'app.log',
      size: 60 * 1024 * 1024
    })
    expect(streamedAdapter.comparableOf({ path: '/p', name: 'p', kind: 'streamed' })['size']).toBe(
      0
    )
  })

  it('never reads as changed on disk', () => {
    expect(streamedAdapter.isSameContent(BIG, { ...BIG, size: 1 })).toBe(true)
  })
})

describe('a workbook', () => {
  it('is read by the grid adapter once main has parsed it', () => {
    const adapter = adapterFor(book([{ name: 'S1', rows: [['a', 1]] }]))
    expect(adapter.id).toBe('xlsx')
    expect(adapter.comparableOf(book([]))).toEqual({ kind: 'spreadsheet', sheets: [] })
    expect(adapter.isSameContent(book([]), book([{ name: 'S1', rows: [] }]))).toBe(false)
    expect(adapter.isSameContent(book([]), book([]))).toBe(true)
  })

  it('is text while it is only named like one, and so is delimited text', () => {
    expect(adapterFor({ name: 'a.xlsx', content: 'hi' })).toBe(textAdapter)
    expect(adapterFor({ name: 'rows.csv', content: 'a,b\n1,2' })).toBe(textAdapter)
  })
})

describe('a file opened on its own', () => {
  it('becomes an unsaved snippet named after it, that knows where it came from', () => {
    expect(openedFileDraft(openedFile('config.yaml', 'a: 1\n'))).toEqual({
      id: null,
      initialName: 'config.yaml',
      initialContent: 'a: 1\n',
      initialLanguage: 'yaml',
      initialTags: [],
      openedPath: '/work/app/config.yaml',
      openedFrom: '/work/app'
    })
    expect(
      openedFileDraft({ path: 'C:\\work\\a.txt', name: 'a.txt', content: '' }).openedFrom
    ).toBe('C:\\work')
  })

  it('takes its syntax from its extension where the picker offers it, and leaves the rest to detection', () => {
    expect(openedFileDraft(openedFile('a.py')).initialLanguage).toBe('python')
    expect(openedFileDraft(openedFile('main.c')).initialLanguage).toBe('auto')
    expect(openedFileDraft(openedFile('README')).initialLanguage).toBe('auto')
  })
})

describe('what Mermaid is told by', () => {
  it('is the keyword a diagram of each kind opens with', () => {
    expect(MERMAID_KEYWORDS).toEqual([
      'flowchart',
      'graph',
      'sequenceDiagram',
      'classDiagram',
      'stateDiagram',
      'stateDiagram-v2',
      'erDiagram',
      'journey',
      'gantt',
      'pie',
      'quadrantChart',
      'requirementDiagram',
      'gitGraph',
      'mindmap',
      'timeline',
      'zenuml',
      'sankey-beta',
      'xychart-beta',
      'block-beta',
      'packet-beta',
      'architecture-beta',
      'kanban',
      'radar-beta',
      'C4Context'
    ])
  })

  it('is drawn on the ground the app has, or a light or a dark one', () => {
    expect(DIAGRAM_THEME_IDS).toEqual(['auto', 'light', 'dark'])
  })
})
