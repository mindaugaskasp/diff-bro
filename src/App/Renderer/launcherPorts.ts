import {
  type LauncherPorts,
  type RowPaint,
  convertRows,
  snippetRows,
  type useComposeSheet,
  type useLauncherHandoff,
  type useLauncherRows
} from '../../Modules/QuickLook/renderer'
import {
  TAGS_BEFORE_MORE,
  effectiveLanguage,
  isSecret,
  languageOf,
  rowColorHex,
  rowColorId
} from '../../Modules/Snippets/renderer'
import { rowKind } from '../../renderer/src/utils/rowKind.js'
import { toolById } from '../../Modules/TextTools/renderer'
import { loadPersistedJson } from '../../renderer/src/persist.js'
import { t } from '../../Shared/Ui/t'
import { detectSnippetLanguage } from './detectSnippetLanguage'
import type { useSnippetStore } from './useSnippetStore'

type Library = Parameters<typeof useComposeSheet>[0]['library'] & {
  readonly entries: ReturnType<typeof useSnippetStore>['entries']
}

// The launcher has no settings store of its own: the main window keeps
// the tools it used last in the settings file.
function storedRecentTools(): readonly string[] {
  const ids: unknown = Reflect.get(loadPersistedJson('settings'), 'recentTools')
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
}

// What the launcher's rows are made of.
export const launcherSources = (library: Library): Parameters<typeof useLauncherRows>[0] => ({
  snippetRows: () => snippetRows(library.entries, { languageOf, isSecret }),
  toolRows: () => convertRows({ translate: t, toolOf: toolById }),
  recentTools: storedRecentTools
})

const composeLanguages = { detect: detectSnippetLanguage, resolve: effectiveLanguage }

// A copy goes through main: the window's own clipboard is refused to it.
export const handoffPorts = (library: Library): Parameters<typeof useLauncherHandoff>[0] => ({
  load: async (id) => library.load(id),
  copyText: async (text) => window.api.copyText(text),
  hide: (): void => {
    void window.api.quickLookHide()
  }
})

// The launcher over the library of this window, sending a row to the
// main window by its kind and id alone.
export const launcherPortsOf = (
  library: Library & { readonly reload: () => void }
): LauncherPorts => ({
  library,
  sources: launcherSources(library),
  languages: composeLanguages,
  handoff: handoffPorts(library),
  openInMain: (row): void => {
    void window.api.quickLookOpen({ kind: row.kind, id: row.id })
  }
})

// How a row of the launcher is painted, as the sidebar paints it.
export const rowPaintOf = (tagColor: RowPaint['tagColor']): RowPaint => ({
  tagColor,
  iconOf: (lang) => rowKind(lang).icon,
  rowColorHex,
  rowColorId,
  tagsBeforeMore: TAGS_BEFORE_MORE
})
