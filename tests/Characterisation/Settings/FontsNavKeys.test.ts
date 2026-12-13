import { describe, expect, it } from 'vitest'
import {
  EDITOR_FONTS,
  type KeyDown,
  type SettingsGroup,
  acceleratorFromEvent,
  acceleratorKeys,
  acceleratorLabel,
  fontStack,
  groupOfPage,
  installedFonts,
  isEditorFont,
  isFontInstalled,
  isValidAccelerator,
  navAfterGroupClick,
  navForPage,
  settingsGroups
} from './rulesSubject'

// A measure of a sample in a font: its own width for a face that is
// installed, the width of the fallback for one that is not.
const measureWith =
  (installed: readonly string[]) =>
  (css: string): number => {
    const named = installed.find((family) => css.includes(`"${family}"`))
    if (named !== undefined) return 100 + named.length
    return css.endsWith('serif') ? 80 : 90
  }

const sameAsSerif = (css: string): number => (css.endsWith('monospace') ? css.length : 80)

describe('the fonts offered for the editor', () => {
  it('are eighteen faces a system may have, none of them fetched', () => {
    expect(EDITOR_FONTS).toHaveLength(18)
    expect([EDITOR_FONTS[0], EDITOR_FONTS.at(-1)]).toEqual(['SF Mono', 'Courier New'])
  })

  it('are installed where they move a measured sample off both fallbacks', () => {
    expect(isFontInstalled('Menlo', measureWith(['Menlo']))).toBe(true)
    expect(isFontInstalled('Fira Code', measureWith(['Menlo']))).toBe(false)
    const seen: string[] = []
    isFontInstalled('Menlo', (css) => seen.push(css))
    expect(seen).toEqual([
      '12px "Menlo", monospace',
      '12px monospace',
      '12px "Menlo", serif',
      '12px serif'
    ])
  })

  it('are not installed where they match one fallback and differ from the other', () => {
    expect(isFontInstalled('Menlo', sameAsSerif)).toBe(false)
  })

  it('are listed in their own order, the installed ones only', () => {
    expect(installedFonts(measureWith(['Courier New', 'Menlo']))).toEqual(['Menlo', 'Courier New'])
    expect(installedFonts(measureWith([]))).toEqual([])
  })

  it('are the only families that may reach the stylesheet, with none for the default', () => {
    expect(
      ['Menlo', '', 'Comic Sans', 'x"; color: red', 42, null].map((family) => isEditorFont(family))
    ).toEqual([true, true, false, false, false, false])
  })

  it('are quoted ahead of a monospace fallback, and nothing for the default', () => {
    expect([fontStack('JetBrains Mono'), fontStack('')]).toEqual([
      '"JetBrains Mono", monospace',
      ''
    ])
  })
})

const pageIds = (groups: readonly SettingsGroup[]): string[] =>
  groups.flatMap((group) => group.pages.map((page) => page.id))

describe('the pages of the settings', () => {
  it('are in three groups, each page once, under keys of the catalogue', () => {
    const groups = settingsGroups(true)
    expect(groups.map((group) => [group.id, group.labelKey])).toEqual([
      ['general', 'settingsDialog.group.general'],
      ['integrations', 'settingsDialog.group.integrations'],
      ['data', 'settingsDialog.group.data']
    ])
    expect(pageIds(groups)).toEqual([
      'appearance',
      'behaviour',
      'tours',
      'shortcuts',
      'desktop',
      'languages',
      'claude',
      'cli',
      'email',
      'network',
      'storage',
      'limits',
      'logs'
    ])
    expect(groups.flatMap((group) => group.pages.map((page) => page.labelKey))).toEqual(
      pageIds(groups).map((id) => `settingsDialog.tab.${id}`)
    )
  })

  it('have Desktop on Windows only', () => {
    expect(pageIds(settingsGroups(false))).toEqual(
      pageIds(settingsGroups(true)).filter((id) => id !== 'desktop')
    )
  })

  it('each sit in one group, and a page that is not here sits in none', () => {
    const groups = settingsGroups(false)
    expect(
      ['appearance', 'tours', 'cli', 'logs', 'desktop', 'nope', null].map((id) =>
        groupOfPage(groups, id)
      )
    ).toEqual(['general', 'general', 'integrations', 'data', null, null, null])
  })
})

describe('the page the settings show', () => {
  const groups = settingsGroups(false)
  const onAppearance = { page: 'appearance', open: 'general' }

  it('is the one asked for, with its group open, or Appearance where it is not here', () => {
    expect(navForPage(groups, 'cli')).toEqual({ page: 'cli', open: 'integrations' })
    expect(navForPage(groups, 'storage')).toEqual({ page: 'storage', open: 'data' })
    expect(['fun', 'desktop', null].map((id) => navForPage(groups, id))).toEqual([
      onAppearance,
      onAppearance,
      onAppearance
    ])
  })

  it('is the first of a group that was folded and is pressed', () => {
    expect(navAfterGroupClick(groups, onAppearance, 'integrations')).toEqual({
      page: 'languages',
      open: 'integrations'
    })
    expect(navAfterGroupClick(groups, onAppearance, 'data')).toEqual({
      page: 'storage',
      open: 'data'
    })
  })

  it('stays where the open group is folded, and where its own folded group is opened again', () => {
    expect(navAfterGroupClick(groups, onAppearance, 'general')).toEqual({
      page: 'appearance',
      open: null
    })
    expect(navAfterGroupClick(groups, { page: 'shortcuts', open: null }, 'general')).toEqual({
      page: 'shortcuts',
      open: 'general'
    })
    expect(navAfterGroupClick(groups, { page: 'shortcuts', open: 'data' }, 'general')).toEqual({
      page: 'shortcuts',
      open: 'general'
    })
  })

  it('is left as it was by a group that is not here', () => {
    expect(navAfterGroupClick(groups, onAppearance, 'nope')).toBe(onAppearance)
  })
})

const keyDown = (code: string, held: Partial<KeyDown> = {}): KeyDown => ({ code, ...held })

const keyNames = (codes: readonly string[]): (string | null)[] =>
  codes.map((code) => acceleratorFromEvent(keyDown(code)))

describe('a shortcut, taken from the keys pressed', () => {
  it('is the modifiers held, in one order, and then the key', () => {
    expect(acceleratorFromEvent(keyDown('KeyP', { ctrlKey: true, shiftKey: true }))).toBe(
      'CommandOrControl+Shift+P'
    )
    expect(
      acceleratorFromEvent(keyDown('Space', { metaKey: true, altKey: true, shiftKey: true }))
    ).toBe('CommandOrControl+Alt+Shift+Space')
    expect(acceleratorFromEvent(keyDown('KeyA', { ctrlKey: true, metaKey: true }))).toBe(
      'CommandOrControl+A'
    )
    expect(acceleratorFromEvent(keyDown('KeyZ'))).toBe('Z')
  })

  it('names a key by where it is on the keyboard', () => {
    expect(keyNames(['KeyA', 'Digit0', 'Digit9', 'F1', 'F9', 'F10', 'F19', 'F20', 'F24'])).toEqual([
      'A',
      '0',
      '9',
      'F1',
      'F9',
      'F10',
      'F19',
      'F20',
      'F24'
    ])
    expect(keyNames(['Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])).toEqual([
      'Return',
      'Up',
      'Down',
      'Left',
      'Right'
    ])
    expect(
      keyNames([
        'Space',
        'Tab',
        'Backspace',
        'Delete',
        'Escape',
        'Home',
        'End',
        'PageUp',
        'PageDown'
      ])
    ).toEqual([
      'Space',
      'Tab',
      'Backspace',
      'Delete',
      'Escape',
      'Home',
      'End',
      'PageUp',
      'PageDown'
    ])
    expect(
      keyNames([
        'Minus',
        'Equal',
        'BracketLeft',
        'BracketRight',
        'Semicolon',
        'Quote',
        'Backquote',
        'Backslash',
        'Comma',
        'Period',
        'Slash'
      ])
    ).toEqual(['-', '=', '[', ']', ';', "'", '`', '\\', ',', '.', '/'])
  })

  it('is none for a modifier alone, or a key that cannot be bound', () => {
    expect(
      [
        'ShiftLeft',
        'MediaPlayPause',
        'F0',
        'F25',
        'F100',
        'KeyAB',
        'XKeyA',
        'Digit10',
        'aF5',
        ''
      ].map((code) => acceleratorFromEvent(keyDown(code, { shiftKey: true })))
    ).toEqual([null, null, null, null, null, null, null, null, null, null])
  })
})

describe('a shortcut, as it is stored', () => {
  it('may be one where it holds a modifier and exactly one key', () => {
    expect(
      [
        'CommandOrControl+Shift+Space',
        'Alt+1',
        'Super+K',
        'Shift+F5',
        'Space',
        'CommandOrControl+Shift',
        'CommandOrControl+A+B',
        'Alt+',
        '',
        null,
        7
      ].map((stated) => isValidAccelerator(stated))
    ).toEqual([true, true, true, true, false, false, false, false, false, false, false])
  })

  it('is shown as the keys of the platform, one chip each', () => {
    expect(acceleratorKeys('CommandOrControl+Alt+Shift+Super+Space', false)).toEqual([
      'Ctrl',
      'Alt',
      'Shift',
      'Super',
      'Space'
    ])
    expect(acceleratorKeys('CommandOrControl+Alt+Shift+Super+Space', true)).toEqual([
      '⌘',
      '⌥',
      '⇧',
      '⌘',
      'Space'
    ])
    expect([acceleratorKeys('', false), acceleratorKeys(null, true)]).toEqual([[], []])
  })

  it('is read out with its keys joined as the platform writes them', () => {
    expect([
      acceleratorLabel('CommandOrControl+Shift+Space', true),
      acceleratorLabel('CommandOrControl+Shift+Space', false),
      acceleratorLabel('', true),
      acceleratorLabel(null, false)
    ]).toEqual(['⌘ ⇧ Space', 'Ctrl+Shift+Space', '', ''])
  })
})
