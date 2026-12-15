import { describe, expect, it } from 'vitest'
import {
  EDITOR_THEME_TOKENS,
  HISTORY_MIN,
  HISTORY_WIDTH,
  MOD,
  byteSize,
  clampHistoryWidth,
  editorThemeOf,
  isHintClear,
  historyWidthOf,
  indentStyleFor,
  menuKeys,
  shortcutGroups
} from './helpersSubject'

describe('a size in words', () => {
  it('is in the unit a reader can hold in their head', () => {
    expect(
      [0, 1, 512, 999, 1023, 1024, 1536, 1024 ** 2, 9.3 * 1024 ** 2, 2.5 * 1024 ** 3].map((bytes) =>
        byteSize(bytes)
      )
    ).toEqual([
      '0 B',
      '1 B',
      '512 B',
      '999 B',
      '1023 B',
      '1.0 KB',
      '1.5 KB',
      '1.0 MB',
      '9.3 MB',
      '2.5 GB'
    ])
  })

  it('stops at terabytes, and has no fraction of a byte', () => {
    expect([1024 ** 4, 1024 ** 5, 0.4, 1.6, '2048'].map((bytes) => byteSize(bytes))).toEqual([
      '1.0 TB',
      '1024.0 TB',
      '0 B',
      '2 B',
      '2.0 KB'
    ])
  })

  it('is nothing for what is no size', () => {
    expect([null, undefined, -5, 'big', Infinity].map((bytes) => byteSize(bytes))).toEqual([
      '0 B',
      '0 B',
      '0 B',
      '0 B',
      '0 B'
    ])
  })
})

describe('a hint at the end of a field', () => {
  const field = { fieldWidth: 380, inset: 8, gap: 16 }

  it('fits up to the point where it and what is typed would touch', () => {
    expect([
      isHintClear({ ...field, typedWidth: 150, hintWidth: 190 }),
      isHintClear({ ...field, typedWidth: 158, hintWidth: 190 }),
      isHintClear({ ...field, typedWidth: 159, hintWidth: 190 }),
      isHintClear({ ...field, typedWidth: 150, hintWidth: 199 })
    ]).toEqual([true, true, false, false])
  })
})

describe('how wide the history panel may be', () => {
  it('is between its least and six tenths of the space it shares', () => {
    expect([HISTORY_WIDTH, HISTORY_MIN]).toEqual([440, 320])
    expect([
      clampHistoryWidth(200, 1000),
      clampHistoryWidth(500, 1000),
      clampHistoryWidth(900, 1000),
      clampHistoryWidth(600.4, 1001),
      clampHistoryWidth(400, 400),
      clampHistoryWidth('500', 1000)
    ]).toEqual([320, 500, 600, 600, 320, 500])
  })

  it('is its default for what is no width', () => {
    expect(['wide', undefined, Infinity].map((width) => clampHistoryWidth(width, 1000))).toEqual([
      440, 440, 440
    ])
  })

  it('is read from what is stored, whatever the window is then', () => {
    expect(
      ['{"width":500}', '{"width":5000}', '{"width":5}', null, '{ nope', '{}', 'null'].map(
        (stored) => historyWidthOf(stored)
      )
    ).toEqual([500, 5000, 320, 440, 440, 440, 440])
  })
})

describe('how a language indents', () => {
  it('is by two spaces where that is its custom', () => {
    expect(
      ['yaml', 'json', 'javascript', 'typescript', 'html', 'xml', 'css', 'mermaid'].map(
        (language) => indentStyleFor(language)
      )
    ).toEqual(Array.from({ length: 8 }, () => ({ insertSpaces: true, tabSize: 2 })))
  })

  it('is by four spaces otherwise, and by tabs in Go', () => {
    expect(
      ['python', 'php', 'java', 'plaintext', ''].map((language) => indentStyleFor(language))
    ).toEqual(Array.from({ length: 5 }, () => ({ insertSpaces: true, tabSize: 4 })))
    expect(indentStyleFor('go')).toEqual({ insertSpaces: false, tabSize: 4 })
  })
})

const TIDE = {
  '--bg': 'rgb(11, 26, 30)',
  '--text': 'rgb(226, 241, 242)',
  '--text-dim': 'rgb(143, 169, 174)',
  '--border': 'rgb(47, 76, 85)',
  '--accent': 'rgb(110, 210, 192)',
  '--diff-add-line': 'rgb(24, 51, 43)',
  '--diff-del-line': 'rgb(45, 40, 42)',
  '--diff-add-text': 'rgb(41, 82, 65)',
  '--diff-del-text': 'rgb(78, 57, 57)'
}

const backgroundOf = (stated: unknown): string | undefined =>
  editorThemeOf({ ...TIDE, '--bg': stated }, true).colors['editor.background']

describe('the colours of the editor', () => {
  it('are the theme’s, each of the editor’s keys from its token', () => {
    expect(editorThemeOf(TIDE, true)).toEqual({
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': '#0b1a1e',
        'editor.foreground': '#e2f1f2',
        'editorGutter.background': '#0b1a1e',
        'editorLineNumber.foreground': '#8fa9ae',
        'editorLineNumber.activeForeground': '#e2f1f2',
        'editorIndentGuide.background': '#2f4c55',
        'editorWhitespace.foreground': '#2f4c55',
        'editorCursor.foreground': '#e2f1f2',
        'diffEditor.insertedLineBackground': '#18332b',
        'diffEditor.removedLineBackground': '#2d282a',
        'diffEditor.insertedTextBackground': '#295241',
        'diffEditor.removedTextBackground': '#4e3939',
        'diffEditorGutter.insertedLineBackground': '#18332b',
        'diffEditorGutter.removedLineBackground': '#2d282a',
        'diffEditorOverview.insertedForeground': '#295241',
        'diffEditorOverview.removedForeground': '#4e3939'
      }
    })
    expect(editorThemeOf(TIDE, false).base).toBe('vs')
  })

  it('are read from every way a browser writes a colour', () => {
    expect(
      [
        '#0B1A1E',
        '#abc',
        ' #0b1a1e ',
        'rgb(11 26 30)',
        'rgba(11, 26, 30, 0.5)',
        'RGB(11.4, 26.5, 300)',
        'color(srgb 0.797255 0.854196 0.903373)',
        'color(srgb 2 0 0.5)'
      ].map((stated) => backgroundOf(stated))
    ).toEqual([
      '#0b1a1e',
      '#aabbcc',
      '#0b1a1e',
      '#0b1a1e',
      '#0b1a1e',
      '#0b1bff',
      '#cbdae6',
      '#ff0080'
    ])
  })

  it('leave out what cannot be read, for the editor fails on a colour it cannot parse', () => {
    for (const stated of ['oklch(0.2 0 0)', '#12', '#12345', 'x#0b1a1e', '', null, undefined]) {
      const { colors } = editorThemeOf({ ...TIDE, '--bg': stated }, true)
      expect(['editor.background' in colors, colors['editor.foreground']]).toEqual([
        false,
        '#e2f1f2'
      ])
    }
  })

  it('name every token they are read from, so one probe reads them all', () => {
    expect(EDITOR_THEME_TOKENS).toEqual(Object.keys(TIDE))
  })
})

const advertisedShortcuts = (): { keys: string; labelKey: string }[] =>
  shortcutGroups().flatMap((group) => [...group.items])
const keysFor = (labelKey: string): string | undefined =>
  advertisedShortcuts().find((shortcut) => shortcut.labelKey === labelKey)?.keys

// Advertised and bound by no menu: the app-wide one, the editor's own,
// and the two the strip binds itself.
const NOT_IN_MENUS = new Set([
  'shortcuts.quickLookAppWide',
  'shortcuts.findInDiff',
  'shortcuts.pasteToCompare',
  'shortcuts.nextComparison',
  'shortcuts.prevComparison'
])

describe('the shortcuts the app advertises', () => {
  it('are in five groups, each under a key of the catalogue', () => {
    expect(shortcutGroups().map((group) => [group.id, group.labelKey, group.items.length])).toEqual(
      [
        ['file', 'shortcuts.group.file', 8],
        ['comparisons', 'shortcuts.group.comparisons', 4],
        ['edit', 'shortcuts.group.edit', 7],
        ['view', 'shortcuts.group.view', 10],
        ['tools', 'shortcuts.group.tools', 6]
      ]
    )
    for (const shortcut of advertisedShortcuts())
      expect(shortcut.labelKey).toMatch(/^shortcuts\.[a-zA-Z0-9]+$/)
  })

  it('are written with the modifier of the platform', () => {
    expect([
      keysFor('shortcuts.saveDiff'),
      keysFor('shortcuts.newComparison'),
      keysFor('shortcuts.closeComparison'),
      keysFor('shortcuts.nextComparison'),
      keysFor('shortcuts.prevComparison'),
      keysFor('shortcuts.commandPalette'),
      keysFor('shortcuts.pasteToCompare'),
      keysFor('shortcuts.presentation'),
      keysFor('shortcuts.toggleSplit'),
      keysFor('shortcuts.zoomIn')
    ]).toEqual([
      `${MOD}+S`,
      `${MOD}+Shift+T`,
      `${MOD}+Shift+W`,
      'Ctrl+Tab',
      'Ctrl+Shift+Tab',
      `${MOD}+Shift+P`,
      `${MOD}+V`,
      'F5',
      `${MOD}+\\`,
      `${MOD}++`
    ])
  })

  it('are each one combination, advertised once', () => {
    const all = advertisedShortcuts().map((shortcut) => shortcut.keys)
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('the shortcuts advertised, against the menus that bind the keys', () => {
  it('include every key a menu binds', () => {
    const known = new Set(advertisedShortcuts().map((shortcut) => shortcut.keys))
    expect(menuKeys().filter(([keys]) => !known.has(keys))).toEqual([])
  })

  it('include none that nothing binds', () => {
    const bound = new Set(menuKeys().map(([keys]) => keys))
    expect(
      advertisedShortcuts().filter(
        (shortcut) => !bound.has(shortcut.keys) && !NOT_IN_MENUS.has(shortcut.labelKey)
      )
    ).toEqual([])
  })

  it('find each key bound by one menu entry only', () => {
    const claims = new Map<string, string[]>()
    for (const [keys, label] of menuKeys()) claims.set(keys, [...(claims.get(keys) ?? []), label])
    expect([...claims].filter(([, labels]) => labels.length > 1)).toEqual([])
  })
})
