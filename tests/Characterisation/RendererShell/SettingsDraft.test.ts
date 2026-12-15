import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Pinia, createPinia, setActivePinia } from 'pinia'
import { type VNode, createApp, h } from 'vue'
import { activeLocale } from '../../../src/Shared/Ui/Locale/activeLocale'
import { setLocale } from '../../../src/Shared/Ui/Locale/setLocale'
import { useEditorFontStore } from '../../../src/App/RendererProcess/Settings/useEditorFontStore'
import { useEmailStore } from '../../../src/App/RendererProcess/Mail/useEmailStore'
import { useOnboardingStore } from '../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'
import { storeText } from '../../../src/App/RendererProcess/Persistence/storeText'
import {
  DRAFTED_KEYS,
  DRAFTED_SETTINGS,
  type SettingsDraft,
  useSettingsDraft
} from './settingsSubject'

let files: Record<string, string>
let pinia: Pinia
let tellMain: ReturnType<typeof vi.fn>

interface Mounted {
  readonly draft: SettingsDraft
  readonly close: ReturnType<typeof vi.fn>
  readonly unmount: () => void
}

function mountDraft(): Mounted {
  const close = vi.fn()
  const holder: { draft?: SettingsDraft } = {}
  const app = createApp({
    setup: (): (() => VNode) => {
      holder.draft = useSettingsDraft(close)
      return (): VNode => h('div')
    }
  })
  app.use(pinia)
  const host = document.createElement('div')
  document.body.append(host)
  app.mount(host)
  const held = holder.draft
  if (held === undefined) throw new Error('the draft did not start')
  return {
    draft: held,
    close,
    unmount: (): void => {
      app.unmount()
    }
  }
}

beforeEach(() => {
  files = {}
  tellMain = vi.fn()
  Reflect.set(window, 'api', {
    storeLoad: (name: string): string | null => files[name] ?? null,
    storeSave: (name: string, contents: string): void => {
      files[name] = contents
    },
    setLocale: tellMain
  })
  setLocale('en')
  pinia = createPinia()
  setActivePinia(pinia)
})
afterEach(() => {
  Reflect.deleteProperty(window, 'api')
  document.body.replaceChildren()
  setLocale('en')
})

describe('what the draft holds', () => {
  it('holds every file a Settings control writes, and nothing the app writes alone', () => {
    expect(DRAFTED_KEYS).toEqual(['settings', 'theme', 'editorFont', 'onboarding', 'email', 'zoom'])
    expect(DRAFTED_SETTINGS).toEqual([
      'userTheme',
      'rotateThemeDaily',
      'locale',
      'maximizeDialogs',
      'showRowTags',
      'nestMultiTag',
      'shutterSound',
      'fileSizeLimitsMb',
      'maxExportHeightPx',
      'maxSnippetSizeKb',
      'closeToTray',
      'autoCloseOldest',
      'restoreSession',
      'autoBackup',
      'autoBackupHours',
      'quickLookShortcut',
      'quickLookCompact'
    ])
  })

  it('writes nothing to a drafted file until Save, and a file outside the draft at once', () => {
    const { draft } = mountDraft()
    useSettingsStore().setShowRowTags(false)
    useSettingsStore().setTheme('dark')
    useEditorFontStore().setFamily('Menlo')
    useEmailStore().setSubjectTemplate('Look at {name}')
    storeText('vault', 'kept')
    expect(Object.keys(files)).toEqual(['vault'])
    draft.save()
    expect(JSON.parse(files['settings'] ?? '{}')).toMatchObject({ showRowTags: false })
    expect(Object.keys(files).toSorted()).toEqual([
      'editorFont',
      'email',
      'settings',
      'theme',
      'vault'
    ])
  })
})

describe('the zoom', () => {
  it('made before Settings opened is kept by a discard, on screen and on disk', () => {
    useUiStore().zoomDiff(1)
    const kept = files['zoom']
    const { draft } = mountDraft()
    draft.requestClose()
    expect(useUiStore().diffZoom).toBe(1.1)
    expect(files['zoom']).toBe(kept)
  })

  it('made while Settings is open reaches disk on Save, and a discard leaves the file', () => {
    const first = mountDraft()
    useUiStore().zoomDiff(1)
    expect(files['zoom']).toBeUndefined()
    first.draft.save()
    expect(files['zoom']).toBe(JSON.stringify({ level: 1.1 }))
    useUiStore().zoomDiff(1)
    first.draft.requestClose()
    first.draft.answer('discard')
    expect(useUiStore().diffZoom).toBe(1.1)
    expect(files['zoom']).toBe(JSON.stringify({ level: 1.1 }))
  })
})

describe("the output pane's zoom", () => {
  it('is no Settings control: a discard leaves it, on screen and on disk', () => {
    useUiStore().zoomOutput(1)
    const { draft } = mountDraft()
    useUiStore().zoomOutput(1)
    expect(draft.isDirty.value).toBe(false)
    draft.requestClose()
    expect(useUiStore().outputZoom).toBe(1.25)
    expect(files['outputZoom']).toBe(JSON.stringify({ level: 1.25 }))
  })
})

describe('whether the draft has changed', () => {
  it('is clean as it opens', () => {
    expect(mountDraft().draft.isDirty.value).toBe(false)
  })

  it('reads a change to any drafted value as one', () => {
    const changes: (() => void)[] = [
      (): void => {
        useSettingsStore().setShowRowTags(false)
      },
      (): void => {
        useEditorFontStore().setFamily('Menlo')
      },
      (): void => {
        useEmailStore().$patch({ noteTemplate: 'Changed' })
      },
      (): void => {
        useOnboardingStore().setOfferTours(false)
      },
      (): void => {
        useOnboardingStore().setShowTips(false)
      },
      (): void => {
        useUiStore().zoomDiff(1)
      }
    ]
    for (const [index, change] of changes.entries()) {
      setActivePinia((pinia = createPinia()))
      const { draft, unmount } = mountDraft()
      change()
      expect(draft.isDirty.value, String(index)).toBe(true)
      unmount()
    }
  })

  it('does not read a change the app made on its own as one', () => {
    const { draft } = mountDraft()
    useSettingsStore().noteToolUsed('json')
    expect(draft.isDirty.value).toBe(false)
  })

  it('is clean again after a Save, and dirty again after the next change', () => {
    const { draft } = mountDraft()
    useSettingsStore().setShowRowTags(false)
    draft.save()
    expect(draft.isDirty.value).toBe(false)
    useSettingsStore().setShowRowTags(true)
    expect(draft.isDirty.value).toBe(true)
    expect(JSON.parse(files['settings'] ?? '{}')).toMatchObject({ showRowTags: false })
  })
})

describe('closing', () => {
  it('closes at once with nothing changed', () => {
    const { draft, close } = mountDraft()
    const after = vi.fn()
    draft.requestClose(after)
    expect(draft.asking.value).toBe(false)
    expect(close).toHaveBeenCalledOnce()
    expect(after).toHaveBeenCalledOnce()
  })

  it('asks before closing on a change, and Keep editing keeps it', () => {
    const { draft, close } = mountDraft()
    const after = vi.fn()
    useUiStore().diffZoom = 1.5
    draft.requestClose(after)
    expect(draft.asking.value).toBe(true)
    expect(close).not.toHaveBeenCalled()
    draft.answer('keep')
    expect(draft.asking.value).toBe(false)
    expect(useUiStore().diffZoom).toBe(1.5)
    draft.requestClose()
    draft.answer('save')
    expect(after).not.toHaveBeenCalled()
    expect(close).toHaveBeenCalledOnce()
  })

  it('ignores a second request while it is asking', () => {
    const { draft } = mountDraft()
    const first = vi.fn()
    const second = vi.fn()
    useSettingsStore().setShowRowTags(false)
    draft.requestClose(first)
    draft.requestClose(second)
    draft.answer('discard')
    expect(first).toHaveBeenCalledOnce()
    expect(second).not.toHaveBeenCalled()
  })

  it('runs what was waiting on the close only once the dialog has closed', () => {
    const after = vi.fn()
    const { draft, close } = mountDraft()
    useSettingsStore().setShowRowTags(false)
    draft.requestClose(after)
    expect(after).not.toHaveBeenCalled()
    draft.answer('save')
    expect(close).toHaveBeenCalledOnce()
    expect(after).toHaveBeenCalledOnce()
    expect(draft.asking.value).toBe(false)
    expect(JSON.parse(files['settings'] ?? '{}')).toMatchObject({ showRowTags: false })
  })

  it('runs what was waiting once, however often the dialog closes after', () => {
    const after = vi.fn()
    const { draft } = mountDraft()
    draft.requestClose(after)
    draft.requestClose()
    expect(after).toHaveBeenCalledOnce()
  })
})

describe('a discard', () => {
  it('restores the draft but keeps what the app changed meanwhile', () => {
    const settings = useSettingsStore()
    const { draft, close } = mountDraft()
    settings.setShowRowTags(false)
    settings.examplesSeeded = true
    draft.requestClose()
    draft.answer('discard')
    expect(close).toHaveBeenCalledOnce()
    expect(settings.showRowTags).toBe(true)
    const saved: unknown = JSON.parse(files['settings'] ?? '{}')
    expect(saved).toMatchObject({ showRowTags: true, examplesSeeded: true })
  })

  it('puts back the font, the mail templates, the zoom and the tours', () => {
    const { draft } = mountDraft()
    const family = useEditorFontStore().family
    const subject = useEmailStore().subjectTemplate
    useEditorFontStore().setFamily('Menlo')
    useEmailStore().$patch({ subjectTemplate: 'Changed' })
    useUiStore().zoomDiff(1)
    useOnboardingStore().setOfferTours(false)
    draft.requestClose()
    draft.answer('discard')
    expect(useEditorFontStore().family).toBe(family)
    expect(useEmailStore().subjectTemplate).toBe(subject)
    expect(useUiStore().diffZoom).toBe(1)
    expect(useOnboardingStore().offerTours).toBe(true)
  })

  it('puts the theme back on screen', () => {
    const { draft } = mountDraft()
    const resolved = useSettingsStore().theme
    useSettingsStore().setTheme(resolved === 'dark' ? 'light' : 'dark')
    draft.requestClose()
    draft.answer('discard')
    expect(useSettingsStore().theme).toBe(resolved)
  })

  it('puts the language back, and tells main', () => {
    const { draft } = mountDraft()
    useSettingsStore().setLocale('en-XA')
    expect(activeLocale()).toBe('en-XA')
    tellMain.mockClear()
    draft.requestClose()
    draft.answer('discard')
    expect(activeLocale()).toBe('en')
    expect(tellMain).toHaveBeenCalledWith('en')
  })

  it('tells main nothing when the language did not change', () => {
    const { draft } = mountDraft()
    useSettingsStore().setShowRowTags(false)
    draft.requestClose()
    draft.answer('discard')
    expect(tellMain).not.toHaveBeenCalled()
  })

  it('keeps the daily tip switch a draft, and Bring back even on a discard', () => {
    const tour = useOnboardingStore()
    tour.tips = { ...tour.tips, known: ['snippet-colour'], seen: ['snippet-colour'] }
    const { draft } = mountDraft()
    tour.setShowTips(false)
    tour.bringBackTips()
    expect(files['onboarding']).toBeUndefined()
    expect(draft.isDirty.value).toBe(true)
    draft.requestClose()
    draft.answer('discard')
    expect(tour.tips.on).toBe(true)
    const saved: unknown = JSON.parse(files['onboarding'] ?? '{}')
    expect(saved).toMatchObject({ tips: { on: true, known: [], seen: [] } })
  })
})

describe('an unmount', () => {
  it('discards a draft still open', () => {
    const { unmount } = mountDraft()
    useSettingsStore().setShowRowTags(false)
    unmount()
    expect(useSettingsStore().showRowTags).toBe(true)
  })

  it('leaves alone what was saved and closed before it', () => {
    const { draft, unmount } = mountDraft()
    useSettingsStore().setShowRowTags(false)
    draft.requestClose()
    draft.answer('save')
    unmount()
    expect(useSettingsStore().showRowTags).toBe(false)
  })

  it('stops holding writes once closed', () => {
    const { draft } = mountDraft()
    draft.requestClose()
    useSettingsStore().setShowRowTags(false)
    expect(JSON.parse(files['settings'] ?? '{}')).toMatchObject({ showRowTags: false })
  })
})
