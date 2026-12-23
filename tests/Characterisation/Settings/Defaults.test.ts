import { describe, expect, it } from 'vitest'
import {
  BACKUP_HOURS,
  DEFAULT_QUICKLOOK_SHORTCUT,
  DEFAULT_SNIPPET_DIALOG_SIZE,
  FILE_TYPE_LIMITS,
  NUMERIC_LIMITS,
  SIDEBAR_PANELS,
  clampBackupHours,
  clampNumber,
  defaultFileLimits,
  sanitizeSidebarPanel,
  sanitizeSize,
  settingsState
} from './rulesSubject'

describe('settings read from an empty file', () => {
  it('are the defaults, every one', () => {
    expect(settingsState({})).toEqual({
      showRowTags: true,
      nestMultiTag: true,
      rotateThemeDaily: false,
      fileSizeLimitsMb: { text: 10, spreadsheet: 25 },
      maxSnippetSizeKb: 512,
      maxExportHeightPx: 8000,
      dialogSizes: {},
      maximizeDialogs: false,
      locale: null,
      shutterSound: true,
      autoCloseOldest: false,
      restoreSession: true,
      autoBackup: true,
      sidebarCollapsed: false,
      sidebarPanel: 'home',
      autoBackupHours: 6,
      examplesSeeded: false,
      recentTools: [],
      quickLookShortcut: 'Control+Alt+Space',
      quickLookCompact: true,
      closeToTray: true,
      tabPlacement: 'top',
      tabColumnWidth: 200,
      documentLayout: 'page',
      userTheme: 'system',
      theme: 'light'
    })
    expect(DEFAULT_QUICKLOOK_SHORTCUT).toBe('Control+Alt+Space')
  })
})

describe('settings read from a file that states them', () => {
  it('are what the file states, where that is the other choice', () => {
    const stated = {
      showRowTags: false,
      nestMultiTag: false,
      rotateThemeDaily: true,
      maximizeDialogs: true,
      shutterSound: false,
      autoCloseOldest: true,
      restoreSession: false,
      autoBackup: false,
      sidebarCollapsed: true,
      examplesSeeded: true,
      closeToTray: false,
      quickLookCompact: false
    }
    expect(settingsState(stated)).toMatchObject(stated)
  })

  it('are the defaults where a switch is stated as something that is no switch', () => {
    const odd = {
      showRowTags: 0,
      nestMultiTag: null,
      rotateThemeDaily: 'yes',
      maximizeDialogs: 1,
      shutterSound: '',
      autoCloseOldest: 'true',
      restoreSession: 0,
      autoBackup: null,
      sidebarCollapsed: 1,
      examplesSeeded: 'true',
      closeToTray: 0,
      quickLookCompact: 0
    }
    expect(settingsState(odd)).toMatchObject({
      showRowTags: true,
      nestMultiTag: true,
      rotateThemeDaily: false,
      maximizeDialogs: false,
      shutterSound: true,
      autoCloseOldest: false,
      restoreSession: true,
      autoBackup: true,
      sidebarCollapsed: false,
      examplesSeeded: false,
      closeToTray: true,
      quickLookCompact: true
    })
  })

  it('keep a language the app has, and none where the file names another', () => {
    expect(
      ['en', 'en-XA', 'tlh', 7, undefined].map((locale) => settingsState({ locale })['locale'])
    ).toEqual(['en', 'en-XA', null, null, null])
  })

  it('keep the tools last used that are named by text, the first of them', () => {
    const recent = ['a', 7, 'b', null, 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']
    const kept = settingsState({ recentTools: recent })['recentTools']
    expect(kept).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'].slice(0, 9))
    expect(settingsState({ recentTools: 'a,b' })['recentTools']).toEqual([])
  })

  it('keep a shortcut that may be one, and the default where it may not', () => {
    expect(
      ['Alt+Shift+D', 'CommandOrControl+Shift+Space', 'garbage', '', 7].map(
        (quickLookShortcut) => settingsState({ quickLookShortcut })['quickLookShortcut']
      )
    ).toEqual([
      'Alt+Shift+D',
      'CommandOrControl+Shift+Space',
      'Control+Alt+Space',
      'Control+Alt+Space',
      'Control+Alt+Space'
    ])
    expect(settingsState({ quickLookShortcut: 'Alt+Shift+D' })).not.toHaveProperty(
      'quickLookShortcutMigrated'
    )
  })

  it('carry nothing the app does not know', () => {
    expect(Object.keys(settingsState({ extra: 1, theme: 'nord' }))).toHaveLength(26)
  })
})

const shownThemes = (outside: { theme?: unknown; isOsDark?: boolean }): unknown[] => {
  const state = settingsState({}, outside)
  return [state['userTheme'], state['theme']]
}

describe('the theme, kept beside the settings', () => {
  it('is what was picked, and what shows is that or the ground the system asks for', () => {
    expect(shownThemes({ theme: 'nord' })).toEqual(['nord', 'nord'])
    expect(shownThemes({ theme: 'nord', isOsDark: true })).toEqual(['nord', 'nord'])
    expect(shownThemes({ theme: 'system', isOsDark: true })).toEqual(['system', 'dark'])
    expect(shownThemes({ theme: 'system' })).toEqual(['system', 'light'])
    expect(shownThemes({ theme: 'midnight', isOsDark: true })).toEqual(['system', 'dark'])
  })
})

const fileLimitsOf = (fileSizeLimitsMb: unknown): unknown =>
  settingsState({ fileSizeLimitsMb })['fileSizeLimitsMb']

describe('the sizes a file may be before it is asked about', () => {
  it('have a default and a cap for text and for spreadsheets', () => {
    expect(
      Object.entries(FILE_TYPE_LIMITS).map(([type, limit]) => [type, limit.default, limit.cap])
    ).toEqual([
      ['text', 10, 200],
      ['spreadsheet', 25, 100]
    ])
    expect(defaultFileLimits()).toEqual({ text: 10, spreadsheet: 25 })
  })

  it('are kept between one megabyte and the cap, each on its own', () => {
    expect(fileLimitsOf({ text: 50, spreadsheet: 60 })).toEqual({ text: 50, spreadsheet: 60 })
    expect(fileLimitsOf({ text: 0, spreadsheet: 101 })).toEqual({ text: 1, spreadsheet: 100 })
    expect(fileLimitsOf({ text: 201, spreadsheet: 1 })).toEqual({ text: 200, spreadsheet: 1 })
    expect(fileLimitsOf({ text: 'big', other: 5 })).toEqual({ text: 10, spreadsheet: 25 })
    expect(fileLimitsOf('none')).toEqual({ text: 10, spreadsheet: 25 })
    expect(fileLimitsOf(null)).toEqual({ text: 10, spreadsheet: 25 })
  })
})

const numericLimitsOf = (stated: object): unknown[] => {
  const state = settingsState(stated)
  return [state['maxSnippetSizeKb'], state['maxExportHeightPx']]
}

describe('the two limits that are plain numbers', () => {
  it('are the size of a snippet and the height of a picture', () => {
    expect(NUMERIC_LIMITS).toEqual({
      maxSnippetSizeKb: { default: 512, min: 16, max: 8192 },
      maxExportHeightPx: { default: 8000, min: 1000, max: 12_000 }
    })
  })

  it('are kept in range, and are the default where the file states no number', () => {
    expect(numericLimitsOf({ maxSnippetSizeKb: 1024, maxExportHeightPx: 4000 })).toEqual([
      1024, 4000
    ])
    expect(numericLimitsOf({ maxSnippetSizeKb: 1, maxExportHeightPx: 1 })).toEqual([16, 1000])
    expect(numericLimitsOf({ maxSnippetSizeKb: 99_999, maxExportHeightPx: 99_999 })).toEqual([
      8192, 12_000
    ])
    expect(numericLimitsOf({ maxSnippetSizeKb: 'x', maxExportHeightPx: null })).toEqual([512, 1000])
  })
})

describe('a number put back in range', () => {
  it('is itself between the two ends, an end past it, and the fallback where it is none', () => {
    expect([
      clampNumber(5, 3, 1, 10),
      clampNumber(1, 3, 1, 10),
      clampNumber(10, 3, 1, 10),
      clampNumber(0, 3, 1, 10),
      clampNumber(11, 3, 1, 10),
      clampNumber('7', 3, 1, 10),
      clampNumber('seven', 3, 1, 10),
      clampNumber(undefined, 3, 1, 10),
      clampNumber(Infinity, null, 1, 10)
    ]).toEqual([5, 1, 10, 1, 10, 7, 3, 3, null])
  })
})

const dialogSizesOf = (dialogSizes: unknown): unknown =>
  settingsState({ dialogSizes })['dialogSizes']

describe('the size a dialog was left at', () => {
  it('is kept where both sides are numbers, each side between its ends', () => {
    expect(sanitizeSize({ width: 560, height: 680 })).toEqual({ width: 560, height: 680 })
    expect(sanitizeSize({ width: 320, height: 240 })).toEqual({ width: 320, height: 240 })
    expect(sanitizeSize({ width: 3000, height: 3000 })).toEqual({ width: 3000, height: 3000 })
    expect(sanitizeSize({ width: 1, height: 1 })).toEqual({ width: 320, height: 240 })
    expect(sanitizeSize({ width: 9000, height: 9000 })).toEqual({ width: 3000, height: 3000 })
  })

  it('is dropped where a side is no number, or it is no size at all', () => {
    expect(
      [{ width: 'wide', height: 400 }, { width: 400 }, { height: 400 }, null, 'big', 7].map(
        (size) => sanitizeSize(size)
      )
    ).toEqual([null, null, null, null, null, null])
  })

  it('is read for each dialog by its name, leaving out the ones that are no size', () => {
    expect(
      dialogSizesOf({ snippet: { width: 600, height: 700 }, tool: { width: 1 }, share: 'big' })
    ).toEqual({ snippet: { width: 600, height: 700 } })
    expect([dialogSizesOf('none'), dialogSizesOf(null), dialogSizesOf(undefined)]).toEqual([
      {},
      {},
      {}
    ])
    expect(DEFAULT_SNIPPET_DIALOG_SIZE).toEqual({ width: 560, height: 680 })
  })
})

describe('the hours between two backups', () => {
  it('are offered from one to a day', () => {
    expect(BACKUP_HOURS).toEqual([1, 3, 6, 12, 24])
  })

  it('are a whole number in that range, and six where the file states none', () => {
    expect(
      [3, 1, 24, 0, 25, 2.4, 2.5, '12', 'often', undefined, Infinity].map((hours) =>
        clampBackupHours(hours)
      )
    ).toEqual([3, 1, 24, 1, 24, 2, 3, 12, 6, 6, 6])
    expect(settingsState({ autoBackupHours: 48 })['autoBackupHours']).toBe(24)
  })
})

describe('the panel the sidebar opens on', () => {
  it('is one of the five, and Home where the file names another', () => {
    expect(SIDEBAR_PANELS).toEqual(['home', 'diffs', 'snippets', 'tools', 'keys'])
    expect(
      ['home', 'diffs', 'snippets', 'tools', 'keys', 'settings', undefined, 3].map((id) =>
        sanitizeSidebarPanel(id)
      )
    ).toEqual(['home', 'diffs', 'snippets', 'tools', 'keys', 'home', 'home', 'home'])
    expect(settingsState({ sidebarPanel: 'tools' })['sidebarPanel']).toBe('tools')
  })
})
