import { beforeEach, describe, expect, it } from 'vitest'
import { themeForDay } from './rulesSubject'
import { settingsDesk } from './storeSubject'

let desk = settingsDesk()
beforeEach(() => {
  desk = settingsDesk()
})

describe('the settings of a fresh install', () => {
  it('are the defaults, and nothing is written for having been read', () => {
    const settings = desk.open()
    expect([
      settings.fileSizeLimitMb('text'),
      settings.fileSizeLimitMb('spreadsheet'),
      settings.fileSizeLimitMb('other'),
      settings.fileSizeLimitBytes('spreadsheet'),
      settings.maxSnippetSizeKb,
      settings.maxSnippetSizeBytes,
      settings.maxExportHeightPx
    ]).toEqual([10, 25, 10, 25 * 1024 * 1024, 512, 512 * 1024, 8000])
    expect([settings.locale, settings.activeLocale, settings.sidebarPanel]).toEqual([
      null,
      'en',
      'home'
    ])
    expect([desk.storedText(), desk.storedTheme()]).toEqual([null, null])
  })

  it('carry nothing a file states that the app no longer has', () => {
    desk.putStoredSettings({ showShortcutBar: false, maxComparisonFileMb: 42 })
    const settings = desk.open()
    expect(['showShortcutBar', 'maxComparisonFileMb'].map((name) => name in settings)).toEqual([
      false,
      false
    ])
    expect(settings.fileSizeLimitMb('text')).toBe(10)
  })

  it('are the defaults where the file is no settings at all', () => {
    for (const text of ['{not json', 'null', '7']) {
      localStorage.setItem('diffbro.settings', text)
      expect(desk.open().maxSnippetSizeKb).toBe(512)
    }
  })
})

const SWITCHES = [
  ['setShowRowTags', 'showRowTags', true],
  ['setNestMultiTag', 'nestMultiTag', true],
  ['setRotateThemeDaily', 'rotateThemeDaily', false],
  ['setShutterSound', 'shutterSound', true],
  ['setRestoreSession', 'restoreSession', true],
  ['setMaximizeDialogs', 'maximizeDialogs', false],
  ['setAutoCloseOldest', 'autoCloseOldest', false],
  ['setAutoBackup', 'autoBackup', true],
  ['setCloseToTray', 'closeToTray', true],
  ['setQuickLookCompact', 'quickLookCompact', true],
  ['setSidebarCollapsed', 'sidebarCollapsed', false]
] as const

describe('a switch, set', () => {
  it.each(SWITCHES)(
    '%s is kept, and is there the next time the app opens',
    (setter, name, isOnAtFirst) => {
      const settings = desk.open()
      expect(settings[name]).toBe(isOnAtFirst)
      settings[setter](!isOnAtFirst)
      expect([settings[name], desk.storedSettings()[name]]).toEqual([!isOnAtFirst, !isOnAtFirst])
      expect(desk.open()[name]).toBe(!isOnAtFirst)
      desk.open()[setter](isOnAtFirst)
      expect(desk.open()[name]).toBe(isOnAtFirst)
    }
  )

  it('is on for anything truthy where it may be said loosely', () => {
    const settings = desk.open()
    settings.setShowRowTags(0)
    settings.setNestMultiTag('')
    settings.setRotateThemeDaily('yes')
    settings.setShutterSound(null)
    settings.setRestoreSession(undefined)
    settings.setMaximizeDialogs(1)
    expect([
      settings.showRowTags,
      settings.nestMultiTag,
      settings.rotateThemeDaily,
      settings.shutterSound,
      settings.restoreSession,
      settings.maximizeDialogs
    ]).toEqual([false, false, true, false, false, true])
  })

  it('is on only for a plain yes where it guards work or the machine', () => {
    const settings = desk.open()
    settings.setAutoCloseOldest('yes')
    settings.setAutoBackup(1)
    settings.setCloseToTray('true')
    settings.setQuickLookCompact(1)
    settings.setSidebarCollapsed(1)
    expect([
      settings.autoCloseOldest,
      settings.autoBackup,
      settings.closeToTray,
      settings.quickLookCompact,
      settings.sidebarCollapsed
    ]).toEqual([false, false, false, false, false])
  })

  it('is read as its default from a file that states something else than a switch', () => {
    desk.putStoredSettings({ restoreSession: 'sure', sidebarCollapsed: 'yes' })
    const settings = desk.open()
    expect([settings.restoreSession, settings.sidebarCollapsed]).toEqual([true, false])
  })
})

describe('the first-run examples', () => {
  it('are decided on once, and that is kept', () => {
    const settings = desk.open()
    expect(settings.examplesSeeded).toBe(false)
    settings.markExamplesSeeded()
    expect([settings.examplesSeeded, desk.open().examplesSeeded]).toEqual([true, true])
    const before = desk.storedText()
    desk.putStoredSettings({ examplesSeeded: true, marker: 1 })
    desk.open().markExamplesSeeded()
    expect(desk.storedSettings()).toHaveProperty('marker')
    expect(before).not.toBeNull()
  })
})

describe('the limits', () => {
  it('are kept between their ends, each kind of file on its own', () => {
    const settings = desk.open()
    settings.setFileSizeLimitMb('spreadsheet', 999_999)
    expect(settings.fileSizeLimitMb('spreadsheet')).toBe(100)
    settings.setFileSizeLimitMb('spreadsheet', 0)
    expect([settings.fileSizeLimitMb('spreadsheet'), settings.fileSizeLimitMb('text')]).toEqual([
      1, 10
    ])
    settings.setFileSizeLimitMb('text', 999_999)
    settings.setFileSizeLimitMb('spreadsheet', 'big')
    expect(settings.fileSizeLimitsMb).toEqual({ text: 200, spreadsheet: 25 })
    expect(settings.fileSizeLimitBytes('text')).toBe(200 * 1024 * 1024)
  })

  it('are written by kind, and a kind the app has not is neither kept nor written', () => {
    const settings = desk.open()
    settings.setFileSizeLimitMb('spreadsheet', 60)
    expect(desk.storedSettings()['fileSizeLimitsMb']).toEqual({ text: 10, spreadsheet: 60 })
    expect(desk.open().fileSizeLimitMb('spreadsheet')).toBe(60)
    const written = desk.storedText()
    desk.open().setFileSizeLimitMb('bogus', 50)
    expect(desk.storedText()).toBe(written)
    expect(desk.open().fileSizeLimitsMb).not.toHaveProperty('bogus')
  })

  it('of a snippet and of a picture are numbers in range, the default where none is stated', () => {
    const settings = desk.open()
    settings.setLimit('maxSnippetSizeKb', 'not a number')
    settings.setLimit('maxExportHeightPx', 'not a number')
    expect([settings.maxSnippetSizeKb, settings.maxExportHeightPx]).toEqual([512, 8000])
    settings.setLimit('maxSnippetSizeKb', 10_000_000)
    settings.setLimit('maxExportHeightPx', 999_999)
    expect([settings.maxSnippetSizeKb, settings.maxExportHeightPx]).toEqual([8192, 12_000])
    settings.setLimit('maxSnippetSizeKb', 1)
    settings.setLimit('maxExportHeightPx', 1)
    expect([settings.maxSnippetSizeKb, settings.maxExportHeightPx]).toEqual([16, 1000])
    settings.setLimit('maxExportHeightPx', 6500)
    expect([desk.open().maxExportHeightPx, desk.open().maxSnippetSizeBytes]).toEqual([
      6500,
      16 * 1024
    ])
  })

  it('are only the two the app has, and a file out of range is put back', () => {
    const settings = desk.open()
    settings.setLimit('maxEverything', 5)
    expect(['maxEverything' in settings, desk.storedText()]).toEqual([false, null])
    desk.putStoredSettings({ maxExportHeightPx: 5_000_000 })
    expect(desk.open().maxExportHeightPx).toBe(12_000)
  })
})

describe('the size a dialog was left at', () => {
  it('is kept by the name of the dialog, each on its own, across launches', () => {
    const settings = desk.open()
    expect(settings.dialogSize('snippet')).toBeNull()
    settings.setDialogSize('snippet', { width: 720, height: 560 })
    settings.setDialogSize('base64', { width: 640, height: 480 })
    const next = desk.open()
    expect([
      next.dialogSize('snippet'),
      next.dialogSize('base64'),
      next.dialogSize('unknown')
    ]).toEqual([{ width: 720, height: 560 }, { width: 640, height: 480 }, null])
  })

  it('is put back in range, and one that is no size is neither kept nor written', () => {
    const settings = desk.open()
    settings.setDialogSize('snippet', { width: 10, height: 99_999 })
    expect(settings.dialogSize('snippet')).toEqual({ width: 320, height: 3000 })
    const written = desk.storedText()
    settings.setDialogSize('snippet', { width: 800 })
    expect([settings.dialogSize('snippet'), desk.storedText()]).toEqual([
      { width: 320, height: 3000 },
      written
    ])
  })

  it('is dropped from a file where it is no size, and its neighbours stay', () => {
    desk.putStoredSettings({
      dialogSizes: { snippet: { width: 'wide', height: 400 }, base64: { width: 600, height: 500 } }
    })
    const settings = desk.open()
    expect([settings.dialogSize('snippet'), settings.dialogSize('base64')]).toEqual([
      null,
      { width: 600, height: 500 }
    ])
  })
})

describe('the shortcut of the quick look-up', () => {
  it('is kept where it may be one, and says so', () => {
    const settings = desk.open()
    expect(settings.quickLookShortcut).toBe('Control+Alt+Space')
    expect(settings.setQuickLookShortcut('Alt+Shift+D')).toBe(true)
    expect([settings.quickLookShortcut, desk.storedSettings()['quickLookShortcut']]).toEqual([
      'Alt+Shift+D',
      'Alt+Shift+D'
    ])
  })

  it('stays as it was where what is offered may not be one, and nothing is written', () => {
    const settings = desk.open()
    expect(settings.setQuickLookShortcut('Space')).toBe(false)
    expect([settings.quickLookShortcut, desk.storedText()]).toEqual(['Control+Alt+Space', null])
    desk.putStoredSettings({ quickLookShortcut: 'garbage' })
    expect(desk.open().quickLookShortcut).toBe('Control+Alt+Space')
  })
})

describe('the tools last used', () => {
  it('are kept the latest first, each once', () => {
    const settings = desk.open()
    for (const id of ['json', 'base64', 'json', 'xml', 'lines', 'uuid']) settings.noteToolUsed(id)
    expect(settings.recentTools).toEqual(['uuid', 'lines', 'xml', 'json', 'base64'])
    expect(desk.storedSettings()['recentTools']).toEqual(settings.recentTools)
    expect(desk.open().recentTools).toEqual(['uuid', 'lines', 'xml', 'json', 'base64'])
  })

  it('are not written again for the tool already first, or one that is no tool', () => {
    const settings = desk.open()
    settings.noteToolUsed('json')
    const written = desk.storedText()
    desk.putStoredSettings({ ...desk.storedSettings(), marker: 1 })
    settings.noteToolUsed('json')
    settings.noteToolUsed('not-a-tool')
    expect([settings.recentTools, desk.storedSettings()['marker']]).toEqual([['json'], 1])
    expect(written).toContain('json')
  })

  it('are read from a file without what is no text', () => {
    desk.putStoredSettings({ recentTools: ['json', 42, 'gone', 'uuid'] })
    expect(desk.open().recentTools).toEqual(['json', 'gone', 'uuid'])
  })
})

describe('the sidebar', () => {
  it('opens on the panel it was left on, where that is one it has', () => {
    const settings = desk.open()
    settings.setSidebarPanel('tools')
    expect(desk.open().sidebarPanel).toBe('tools')
    const written = desk.storedText()
    desk.open().setSidebarPanel('external')
    expect([desk.open().sidebarPanel, desk.storedText()]).toEqual(['tools', written])
    desk.putStoredSettings({ sidebarPanel: 'saved' })
    expect(desk.open().sidebarPanel).toBe('home')
  })
})

describe('the hours between two backups', () => {
  it('are kept as a whole number from one to a day', () => {
    const settings = desk.open()
    expect(settings.autoBackupHours).toBe(6)
    settings.setAutoBackupHours(3)
    expect(desk.open().autoBackupHours).toBe(3)
    settings.setAutoBackupHours(99)
    settings.setAutoBackupHours('often')
    expect([settings.autoBackupHours, desk.storedSettings()['autoBackupHours']]).toEqual([6, 6])
  })
})

describe('the language', () => {
  it('is none until one is picked, then kept, and main is told', () => {
    const settings = desk.open()
    settings.setLocale('en-XA')
    expect([settings.locale, settings.activeLocale, desk.storedSettings()['locale']]).toEqual([
      'en-XA',
      'en-XA',
      'en-XA'
    ])
    expect(desk.toldMain).toEqual(['en-XA'])
    expect(desk.open().locale).toBe('en-XA')
    settings.setLocale('en')
  })

  it('is English where one the app has not is picked', () => {
    const settings = desk.open()
    settings.setLocale('en-XA')
    settings.setLocale('kl')
    expect(settings.locale).toBe('en')
    settings.setLocale('en-XA')
    settings.setLocale(null)
    expect([settings.locale, desk.toldMain]).toEqual(['en', ['en-XA', 'en', 'en-XA', 'en']])
  })

  it('is none from a file that names one the app has not', () => {
    desk.putStoredSettings({ locale: '../../etc' })
    expect(desk.open().locale).toBeNull()
  })

  it('is set where main cannot be told', () => {
    Reflect.deleteProperty(window, 'api')
    const settings = desk.open()
    settings.setLocale('en-XA')
    expect(settings.locale).toBe('en-XA')
    settings.setLocale('en')
  })
})

describe('the theme', () => {
  it('is System to begin with, which is the ground the system asks for', () => {
    desk.setOsDark(true)
    const settings = desk.open()
    expect([settings.userTheme, settings.theme, settings.pickedTheme]).toEqual([
      'system',
      'dark',
      'system'
    ])
    expect(desk.stampedTheme()).toBeUndefined()
    settings.initTheme()
    expect(desk.stampedTheme()).toBe('dark')
  })

  it('follows the system as it changes, and nothing is written for that', () => {
    const settings = desk.open()
    settings.initTheme()
    desk.setOsDark(true)
    expect([settings.theme, desk.stampedTheme(), settings.userTheme, desk.storedTheme()]).toEqual([
      'dark',
      'dark',
      'system',
      null
    ])
  })

  it('is the one picked whatever the system asks for, and is kept under its own key', () => {
    const settings = desk.open()
    settings.initTheme()
    settings.setTheme('nord')
    desk.setOsDark(true)
    expect([settings.theme, settings.userTheme, desk.stampedTheme(), desk.storedTheme()]).toEqual([
      'nord',
      'nord',
      'nord',
      'nord'
    ])
    expect(desk.storedText()).toBeNull()
    desk.putStoredTheme('light')
    expect([desk.open().userTheme, desk.open().theme]).toEqual(['light', 'light'])
  })

  it('is System where one that is no theme is picked', () => {
    const settings = desk.open()
    settings.setTheme('neon')
    settings.setTheme('bogus')
    expect([settings.userTheme, settings.theme, desk.storedTheme()]).toEqual([
      'system',
      'light',
      'system'
    ])
  })

  it('flips its ground at the toggle, from what shows, and that takes the place of System', () => {
    desk.setOsDark(true)
    const settings = desk.open()
    settings.initTheme()
    settings.toggleTheme()
    expect([settings.theme, settings.userTheme, desk.storedTheme()]).toEqual([
      'light',
      'light',
      'light'
    ])
    settings.toggleTheme()
    expect([settings.theme, desk.stampedTheme()]).toEqual(['dark', 'dark'])
    settings.setTheme('neon')
    settings.toggleTheme()
    expect(settings.theme).toBe('light')
    settings.setTheme('solar')
    settings.toggleTheme()
    expect(settings.theme).toBe('dark')
  })

  it('is the day’s while they rotate, and the one picked is kept for after', () => {
    const settings = desk.open()
    settings.setTheme('neon')
    settings.setRotateThemeDaily(true)
    expect(settings.theme).toBe('neon')
    settings.resolveActiveTheme()
    expect([settings.theme, settings.userTheme, settings.pickedTheme, desk.stampedTheme()]).toEqual(
      [themeForDay(), 'neon', themeForDay(), themeForDay()]
    )
    settings.setTheme('solar')
    expect([settings.userTheme, settings.theme]).toEqual(['solar', themeForDay()])
    settings.setRotateThemeDaily(false)
    settings.resolveActiveTheme()
    expect([settings.theme, settings.pickedTheme]).toEqual(['solar', 'solar'])
  })
})

describe('the settings, in a backup', () => {
  it('are what the file holds, with the theme that was picked', () => {
    const settings = desk.open()
    expect(settings.backupState()).toEqual({ theme: 'system' })
    settings.setTheme('nord')
    settings.setMaximizeDialogs(true)
    const backup = settings.backupState()
    expect([backup['theme'], backup['maximizeDialogs'], Object.keys(backup).length]).toEqual([
      'nord',
      true,
      25
    ])
  })

  it('are put back in range from one, written, and the theme shows at once', () => {
    const settings = desk.open()
    settings.restoreState({
      theme: 'nord',
      maxSnippetSizeKb: 99_999,
      showRowTags: false,
      sidebarPanel: 'nowhere',
      extra: 1
    })
    expect([
      settings.userTheme,
      settings.theme,
      desk.stampedTheme(),
      settings.maxSnippetSizeKb,
      settings.showRowTags,
      settings.sidebarPanel
    ]).toEqual(['nord', 'nord', 'nord', 8192, false, 'home'])
    expect(desk.storedSettings()).toMatchObject({ maxSnippetSizeKb: 8192, showRowTags: false })
    expect('extra' in settings).toBe(false)
  })

  it('are left as they are by a backup that holds none', () => {
    const settings = desk.open()
    settings.setMaximizeDialogs(true)
    const written = desk.storedText()
    for (const state of [null, undefined, 'settings', 7]) settings.restoreState(state)
    expect([settings.maximizeDialogs, desk.storedText()]).toEqual([true, written])
  })
})

describe('the face of the editor', () => {
  it('is the default to begin with, and a chosen one is kept', () => {
    expect(desk.openFonts().family).toBe('')
    desk.openFonts().setFamily('Menlo')
    expect([desk.storedFont()['family'], desk.openFonts().family]).toEqual(['Menlo', 'Menlo'])
  })

  it('is the default where one off the list is asked for, or stored', () => {
    const fonts = desk.openFonts()
    fonts.setFamily('Menlo')
    fonts.setFamily('x"; color: red')
    expect([fonts.family, desk.storedFont()['family']]).toEqual(['', ''])
    desk.putStoredFont({ family: 'Comic Sans' })
    expect(desk.openFonts().family).toBe('')
    desk.putStoredFont({ face: 'Menlo' })
    expect(desk.openFonts().family).toBe('')
  })
})
