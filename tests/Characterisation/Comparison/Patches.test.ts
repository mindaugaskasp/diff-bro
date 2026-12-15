import { describe, expect, it } from 'vitest'
import {
  type Compared,
  type FormatHint,
  MAX_DIFF_LINES,
  alignedLines,
  appliedPatch,
  comparedSides,
  copyableSide,
  diffHtml,
  formatBanner,
  isCopyableSide,
  openWithTarget,
  shouldOpenDropAsSnippet,
  unifiedPatch
} from './patchSubject'

const numberedLines = (count: number, changed: Readonly<Record<number, string>> = {}): string =>
  `${Array.from({ length: count }, (_unused, line) => changed[line] ?? `L${line.toString()}`).join('\n')}\n`

const signsOf = (left: string, right: string): string => {
  const lines = alignedLines(left, right)
  return typeof lines === 'string' ? lines : lines.map((line) => line.sign + line.text).join(',')
}

const headersOf = (patch: string): string[] =>
  patch.split('\n').filter((line) => line.startsWith('@@'))

const FILES: Compared = { mode: 'files' }
const DROP = { count: 1, targetSide: null, hasLeft: false, hasRight: false, isOnSnippet: false }
const JSON_OK: FormatHint = { kind: 'json', isValid: true }
const XML_OK: FormatHint = { kind: 'xml', isValid: true }
const XML_BAD: FormatHint = { kind: 'xml', isValid: false, line: 3, column: 7, error: 'boom' }

describe('two texts, line by line', () => {
  it('are aligned with the line number each line has on either side', () => {
    expect(alignedLines('a\nb\nc\n', 'a\nx\nc\n')).toEqual([
      { sign: ' ', text: 'a', oldNo: 1, newNo: 1 },
      { sign: '-', text: 'b', oldNo: 2, newNo: null },
      { sign: '+', text: 'x', oldNo: null, newNo: 2 },
      { sign: ' ', text: 'c', oldNo: 3, newNo: 3 }
    ])
  })

  it('take the removed line before the added one, and what is left of either side last', () => {
    expect(signsOf('a\nb', 'b\nc')).toBe('-a, b,+c')
    expect(signsOf('a\nb\nc', 'a')).toBe(' a,-b,-c')
    expect(signsOf('a', 'a\nb\nc')).toBe(' a,+b,+c')
    expect(signsOf('x\na', 'a')).toBe('-x, a')
    expect(signsOf('', 'a')).toBe('+a')
  })

  it('do not count one newline at the end as a line of its own', () => {
    expect(alignedLines('a\n', 'a')).toEqual([{ sign: ' ', text: 'a', oldNo: 1, newNo: 1 }])
    expect(alignedLines('', '')).toEqual([])
    expect(alignedLines('\n', '')).toEqual([])
    expect(alignedLines('a\n\n', 'a\n')).toHaveLength(2)
  })

  it('are refused past four thousand lines on either side', () => {
    expect(MAX_DIFF_LINES).toBe(4000)
    expect(alignedLines(numberedLines(4001), 'a')).toBe('too-large')
    expect(alignedLines('a', numberedLines(4001))).toBe('too-large')
    expect(alignedLines(numberedLines(4000), numberedLines(4000))).toHaveLength(4000)
    expect(unifiedPatch(numberedLines(4001), 'a')).toBe('too-large')
    expect(diffHtml(numberedLines(4001), 'a')).toBe('too-large')
  })
})

describe('a unified diff', () => {
  it('is the patch git applies, under the two labels', () => {
    expect(unifiedPatch('a\nb\nc\n', 'a\nx\nc\n')).toBe(
      '--- original\n+++ changed\n@@ -1,3 +1,3 @@\n a\n-b\n+x\n c\n'
    )
    expect(unifiedPatch('a\n', 'b\n', { leftLabel: 'a/f.txt', rightLabel: 'b/f.txt' })).toBe(
      '--- a/f.txt\n+++ b/f.txt\n@@ -1,1 +1,1 @@\n-a\n+b\n'
    )
    expect(unifiedPatch('a\n', 'b\n', { leftLabel: 'only' })).toMatch(
      /^--- only\n\+\+\+ changed\n/u
    )
  })

  it('is empty for two sides that do not differ', () => {
    expect(unifiedPatch('a\nb\n', 'a\nb')).toBe('')
    expect(unifiedPatch('', '')).toBe('')
  })

  it('starts a side that gives nothing at line 0', () => {
    expect(unifiedPatch('', 'a\n')).toBe('--- original\n+++ changed\n@@ -0,0 +1,1 @@\n+a\n')
    expect(unifiedPatch('a\n', '')).toBe('--- original\n+++ changed\n@@ -1,1 +0,0 @@\n-a\n')
  })

  it('keeps three lines around a change, and joins changes whose context would touch', () => {
    expect(
      headersOf(unifiedPatch(numberedLines(20), numberedLines(20, { 2: 'X', 10: 'Y' })))
    ).toEqual(['@@ -1,6 +1,6 @@', '@@ -8,7 +8,7 @@'])
    expect(
      headersOf(unifiedPatch(numberedLines(20), numberedLines(20, { 2: 'X', 9: 'Y' })))
    ).toEqual(['@@ -1,13 +1,13 @@'])
    expect(headersOf(unifiedPatch(numberedLines(20), numberedLines(20, { 19: 'Z' })))).toEqual([
      '@@ -17,4 +17,4 @@'
    ])
  })
})

describe('applying a unified diff', () => {
  it('turns the left side into the right, whatever lies between them', () => {
    const pairs: [string, string][] = [
      ['a\nb\nc\n', 'a\nx\nc\n'],
      [numberedLines(40), numberedLines(40, { 2: 'X', 20: 'Y\nY2', 39: 'Z' })],
      [numberedLines(30), numberedLines(12)],
      ['', 'new\nfile\n'],
      ['gone\n', '']
    ]
    for (const [left, right] of pairs) {
      expect(appliedPatch(left, unifiedPatch(left, right))).toEqual({ output: right, rejected: [] })
    }
  })

  it('ends the text the way it ended before', () => {
    expect(appliedPatch('a\nb', unifiedPatch('a\nb', 'a\nx'))).toEqual({
      output: 'a\nx',
      rejected: []
    })
    expect(appliedPatch('a\nb\n', unifiedPatch('a\nb', 'a\nx'))).toEqual({
      output: 'a\nx\n',
      rejected: []
    })
    expect(appliedPatch('a\n', '@@ -1,1 +0,0 @@\n-a\n')).toEqual({ output: '', rejected: [] })
  })

  it('rejects a hunk that does not match the text, by position, and still applies the rest', () => {
    const patch = unifiedPatch(numberedLines(20), numberedLines(20, { 2: 'X', 15: 'Y' }))
    const moved = numberedLines(20, { 1: 'different' })
    expect(appliedPatch(moved, patch)).toEqual({
      output: numberedLines(20, { 1: 'different', 15: 'Y' }),
      rejected: [0]
    })
    expect(appliedPatch('nothing alike\n', patch)).toEqual({
      output: 'nothing alike\n',
      rejected: [0, 1]
    })
  })

  it('reads the hunks alone: no file headers, no counts, and no line that is not one of a hunk', () => {
    expect(
      appliedPatch('a\nb\n', 'junk\n@@ -2 +2 @@ section\n-b\n\\ No newline at end of file\n+x\n')
    ).toEqual({
      output: 'a\nx\n',
      rejected: []
    })
    expect(appliedPatch('a\n\nb\n', '@@ -1,3 +1,3 @@\n a\n \n-b\n+x\n')).toEqual({
      output: 'a\n\nx\n',
      rejected: []
    })
  })

  it('is not a unified diff without a hunk', () => {
    expect(appliedPatch('a\n', '--- a\n+++ b\n')).toBe('not-a-unified-diff')
    expect(appliedPatch('a\n', '')).toBe('not-a-unified-diff')
  })

  it('applies a hunk of any size', () => {
    const added = Array.from({ length: 20_000 }, (_unused, line) => `+l${line.toString()}`).join(
      '\n'
    )
    const told = appliedPatch('keep\n', `@@ -1,1 +1,20001 @@\n keep\n${added}\n`)
    expect(typeof told === 'string' ? told : told.output.split('\n').slice(0, 3)).toEqual([
      'keep',
      'l0',
      'l1'
    ])
    expect(typeof told === 'string' ? told : told.output.split('\n')).toHaveLength(20_002)
  })
})

describe('a comparison as an HTML page', () => {
  const page = diffHtml('a\n<b>\n', 'a\nx & y\n', { leftName: 'a<1>.txt', rightName: 'b&2.txt' })

  it('is one row a line, with every piece of text escaped', () => {
    expect(page).toContain(
      '<table><tbody>' +
        '<tr class="ctx"><td class="ln">1</td><td class="ln">1</td><td class="sg"></td><td>a</td></tr>' +
        '<tr class="del"><td class="ln">2</td><td class="ln"></td><td class="sg">-</td><td>&lt;b&gt;</td></tr>' +
        '<tr class="add"><td class="ln"></td><td class="ln">2</td><td class="sg">+</td><td>x &amp; y</td></tr>' +
        '</tbody></table>'
    )
  })

  it('is titled by the two names, escaped, or Left and Right', () => {
    expect(page).toContain('<title>a&lt;1&gt;.txt ↔ b&amp;2.txt — Diff Bro</title>')
    expect(page).toContain('<h1>a&lt;1&gt;.txt ↔ b&amp;2.txt</h1>')
    expect(diffHtml('a', 'b')).toContain('<h1>Left ↔ Right</h1>')
    expect(diffHtml('a', 'b', { leftName: 'only' })).toContain('<h1>only ↔ Right</h1>')
  })

  it('stands alone: a whole document that loads nothing from anywhere', () => {
    expect(page.startsWith('<!doctype html>\n<html lang="en"><head><meta charset="utf-8">')).toBe(
      true
    )
    expect(page.endsWith('</div></body></html>')).toBe(true)
    expect(page).toContain('<style>')
    expect(page).not.toMatch(/https?:|src=|href=|<script|@import|url\(/iu)
  })
})

describe('the text of each side', () => {
  it('is the two files, or stand-ins with no text where a side is empty', () => {
    const left = { name: 'a.txt', content: 'A' }
    expect(comparedSides({ ...FILES, left })).toEqual([left, { name: 'Right', content: '' }])
    expect(comparedSides(FILES)).toEqual([
      { name: 'Left', content: '' },
      { name: 'Right', content: '' }
    ])
  })

  it('is what was pasted, or the file dropped on a pasted side', () => {
    const pasted: Compared = { mode: 'paste', pasteLeft: 'typed', pasteRight: 'also typed' }
    expect(comparedSides(pasted)).toEqual([
      { name: 'Left', content: 'typed' },
      { name: 'Right', content: 'also typed' }
    ])
    const dropped = { name: 'b.txt', content: 'B' }
    expect(
      comparedSides({ ...pasted, pasteRightFile: dropped, left: { name: 'ignored' } })[1]
    ).toBe(dropped)
  })

  it('can be copied only where a side holds text', () => {
    expect(isCopyableSide({ content: 'x' })).toBe(true)
    for (const file of [
      { content: '' },
      { sheets: [] },
      { path: '/big' },
      { content: 7 },
      null,
      undefined
    ]) {
      expect(isCopyableSide(file)).toBe(false)
    }
  })

  it('is handed to the clipboard as its name and text, the left unless the right is asked for', () => {
    const fileWithPath = { name: 'a', content: 'A', path: '/a' }
    const both: Compared = {
      ...FILES,
      left: fileWithPath,
      right: { name: 'b', content: '' }
    }
    expect(copyableSide(both, 'left')).toEqual({ name: 'a', content: 'A' })
    expect(copyableSide(both, 'right')).toBeNull()
    expect(copyableSide({ mode: 'paste', pasteRight: 'typed' }, 'right')).toEqual({
      name: 'Right',
      content: 'typed'
    })
  })
})

describe('where a file opened from outside goes', () => {
  it('fills the left, then the right, of a tab this flow opened, then starts a new tab', () => {
    expect(openWithTarget({ isOpenWithTab: true, hasLeft: false, hasRight: false })).toEqual({
      isNewTab: false,
      side: 'left'
    })
    expect(openWithTarget({ isOpenWithTab: true, hasLeft: true, hasRight: false })).toEqual({
      isNewTab: false,
      side: 'right'
    })
    expect(openWithTarget({ isOpenWithTab: true, hasLeft: false, hasRight: true })).toEqual({
      isNewTab: false,
      side: 'left'
    })
    expect(openWithTarget({ isOpenWithTab: true, hasLeft: true, hasRight: true })).toEqual({
      isNewTab: true,
      side: 'left'
    })
  })

  it('never fills a comparison the reader set up by hand', () => {
    for (const isOpenWithTab of [false, null]) {
      expect(openWithTarget({ isOpenWithTab, hasLeft: true, hasRight: false })).toEqual({
        isNewTab: true,
        side: 'left'
      })
    }
  })

  it('opens one file dropped on an empty window as a snippet, and nothing else', () => {
    expect(shouldOpenDropAsSnippet(DROP)).toBe(true)
    for (const other of [
      { count: 2 },
      { count: 0 },
      { targetSide: 'left' },
      { hasLeft: true },
      { hasRight: true },
      { isOnSnippet: true }
    ]) {
      expect(shouldOpenDropAsSnippet({ ...DROP, ...other })).toBe(false)
    }
  })
})

describe('the banner offering to format', () => {
  it('is nothing with no hint on either side', () => {
    expect(formatBanner(null, null)).toBeNull()
  })

  it('offers to format the one side that looks structured', () => {
    expect(formatBanner(JSON_OK, null)).toEqual({
      message: 'formatBanner.looksLike(side=common.left,kind=JSON)',
      isInvalid: false,
      canFormatBoth: false,
      formatSide: 'left',
      formatLabel: 'formatBanner.format',
      dismissSides: ['left']
    })
    expect(formatBanner(null, XML_OK)).toMatchObject({
      message: 'formatBanner.looksLike(side=common.right,kind=XML)',
      formatSide: 'right',
      dismissSides: ['right']
    })
  })

  it('offers both sides at once where both parse, naming the kind where it is one', () => {
    expect(formatBanner(JSON_OK, JSON_OK)).toEqual({
      message: 'diffNotices.bothSidesLookLike(kind=JSON)',
      isInvalid: false,
      canFormatBoth: true,
      formatSide: null,
      formatLabel: 'formatBanner.format',
      dismissSides: ['left', 'right']
    })
    expect(formatBanner(JSON_OK, XML_OK)?.message).toBe('diffNotices.bothSidesLookLikeStructured')
    expect(formatBanner(XML_OK, XML_OK)?.message).toBe('diffNotices.bothSidesLookLike(kind=XML)')
  })

  it('says where and why a side does not parse, and names the side it can still format', () => {
    expect(formatBanner(JSON_OK, XML_BAD)).toEqual({
      message:
        'formatBanner.looksLike(side=common.left,kind=JSON) · ' +
        'formatBanner.doesNotParse(side=common.right,kind=XML,where=formatBanner.atLine(line=3,col=7),why=: boom)',
      isInvalid: false,
      canFormatBoth: false,
      formatSide: 'left',
      formatLabel: 'formatBanner.formatSide(side=common.left)',
      dismissSides: ['left', 'right']
    })
    expect(formatBanner(XML_BAD, XML_OK)).toMatchObject({
      formatSide: 'right',
      formatLabel: 'formatBanner.formatSide(side=common.right)'
    })
  })

  it('is a fault alone where nothing here can be formatted', () => {
    const bare: FormatHint = { kind: 'json', isValid: false }
    expect(formatBanner(bare, XML_BAD)).toEqual({
      message:
        'formatBanner.doesNotParse(side=common.left,kind=JSON,where=,why=) · ' +
        'formatBanner.doesNotParse(side=common.right,kind=XML,where=formatBanner.atLine(line=3,col=7),why=: boom)',
      isInvalid: true,
      canFormatBoth: false,
      formatSide: null,
      formatLabel: 'formatBanner.format',
      dismissSides: ['left', 'right']
    })
    expect(formatBanner(null, bare)).toMatchObject({
      isInvalid: true,
      formatSide: null,
      dismissSides: ['right']
    })
  })
})
