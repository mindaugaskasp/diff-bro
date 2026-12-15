import { describe, expect, it } from 'vitest'
import { clipboardSnippetName, shQuote, tabsFullMessage } from './subject'

describe('a word quoted for /bin/sh', () => {
  // The app path is written into generated scripts; a quote or $(…) in it would
  // end the string and run the rest.
  it.each([
    ["it's", String.raw`'it'\''s'`],
    ["''", String.raw`''\'''\'''`],
    ['$(rm -rf ~)', "'$(rm -rf ~)'"],
    ['`id`', "'`id`'"],
    ['a"b\\c', String.raw`'a"b\c'`],
    ['a;b && c | d > e', "'a;b && c | d > e'"],
    ['two\nlines', "'two\nlines'"],
    ['/Applications/Diff Bro.app', "'/Applications/Diff Bro.app'"],
    ['', "''"]
  ])('holds %j as one literal word', (text, quoted) => {
    expect(shQuote(text)).toBe(quoted)
  })

  it('quotes what is not text as its text', () => {
    expect(shQuote(42)).toBe("'42'")
  })
})

describe('the refusal shown when every comparison is in use', () => {
  it('names one file, or two, by their names and not their paths', () => {
    expect(tabsFullMessage(['/a/b/one.json'], 8)).toBe(
      "Can't open one.json — all 8 comparisons are in use. Close one and try again."
    )
    expect(tabsFullMessage(['/a/one.json', String.raw`C:\b\two.json`], 8)).toContain(
      'one.json and two.json'
    )
  })

  it('lists up to five and counts the rest', () => {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name) => `/tmp/${name}.txt`)
    expect(tabsFullMessage(files.slice(0, 3), 8)).toContain('a.txt, b.txt and c.txt')
    expect(tabsFullMessage(files.slice(0, 5), 8)).toContain('a.txt, b.txt, c.txt, d.txt and e.txt')
    expect(tabsFullMessage(files, 8)).toContain('a.txt, b.txt, c.txt, d.txt, e.txt and 2 more')
  })

  // A git comparison is one file name twice: a before copy and an after copy.
  it('says a name once however many times it was blocked', () => {
    expect(tabsFullMessage(['/before/a.js', '/after/a.js'], 3)).toBe(
      "Can't open a.js — all 3 comparisons are in use. Close one and try again."
    )
  })

  it('still says something with no file to name', () => {
    for (const files of [[], null, undefined, ['', '/']]) {
      expect(tabsFullMessage(files, 8)).toBe(
        "Can't open those files — all 8 comparisons are in use. Close one and try again."
      )
    }
  })
})

describe('the name a clipboard capture is saved under', () => {
  it('is when it was taken, padded, to the minute', () => {
    expect(clipboardSnippetName(new Date(2026, 7, 1, 9, 4, 59))).toBe(
      'Clipboard - 2026-08-01 09:04'
    )
    expect(clipboardSnippetName(new Date(2026, 11, 31, 23, 59))).toBe(
      'Clipboard - 2026-12-31 23:59'
    )
  })
})
