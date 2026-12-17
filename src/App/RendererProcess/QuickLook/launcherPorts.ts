import {
  type LauncherPorts,
  type RowPaint,
  convertRows,
  isUnreadableLibrary,
  snippetRows,
  type useComposeSheet,
  type useLauncherHandoff,
  type useLauncherRows
} from '../../../Modules/QuickLook/renderer'
import {
  SNIPPET_LANGUAGES,
  effectiveLanguage,
  isSecret,
  languageOf,
  rowColorHex,
  rowColorId
} from '../../../Modules/Snippets/renderer'
import { rowKind } from '../../../Shared/Ui/Row/rowKind'
import { TOOL_GROUPS, toolAliases, toolById, toolHue } from '../../../Modules/TextTools/renderer'
import { storedSetting } from '../Persistence/storedSetting'
import { storedText } from '../Persistence/storedText'
import { t } from '../../../Shared/Ui/Locale/t'
import { detectSnippetLanguage } from '../Snippets/detectSnippetLanguage'
import type { useSnippetStore } from '../Snippets/useSnippetStore'
import { launcherSizing } from './launcherSizing'

type Library = Parameters<typeof useComposeSheet>[0]['library'] & {
  readonly entries: ReturnType<typeof useSnippetStore>['entries']
}

// The launcher has no settings store of its own: the main window keeps
// the tools it used last in the settings file.
function storedRecentTools(): readonly string[] {
  const ids: unknown = storedSetting('recentTools')
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
}

const GROUP_OF = new Map(TOOL_GROUPS.flatMap((group) => group.ids.map((id) => [id, group])))

type OfferedTool = NonNullable<ReturnType<Parameters<typeof convertRows>[0]['toolOf']>>

export function offeredTool(id: string): OfferedTool | undefined {
  const tool = toolById(id)
  const group = GROUP_OF.get(id)
  if (!tool || !group) return undefined
  return {
    nameKey: tool.nameKey,
    aliases: toolAliases(tool, t),
    icon: tool.icon,
    kindKey: tool.kindKey,
    hue: toolHue(id),
    groupKey: group.labelKey
  }
}

// What the launcher's rows are made of.
export const launcherSources = (library: Library): Parameters<typeof useLauncherRows>[0] => ({
  snippetRows: () => snippetRows(library.entries, { languageOf, isSecret }),
  toolRows: () => convertRows({ translate: t, toolOf: offeredTool }),
  recentTools: storedRecentTools,
  isLibraryUnreadable: () =>
    library.entries.length === 0 && isUnreadableLibrary(storedText('snippets'))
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
  library: {
    create: library.create,
    update: library.update,
    load: library.load,
    reload: library.reload,
    isWritable: (): boolean => !isUnreadableLibrary(storedText('snippets'))
  },
  sources: launcherSources(library),
  languages: composeLanguages,
  handoff: handoffPorts(library),
  sizing: launcherSizing(),
  openInMain: (row): void => {
    void window.api.quickLookOpen({ kind: row.kind, id: row.id })
  }
})

export const languageName = (lang: string): string =>
  t(SNIPPET_LANGUAGES.find((language) => language.id === lang)?.labelKey ?? 'language.plaintext')

// How a row of the launcher is painted, as the sidebar paints it.
export const rowPaintOf = (tagColor: RowPaint['tagColor']): RowPaint => ({
  tagColor,
  iconOf: (lang) => rowKind(lang).icon,
  rowColorHex,
  rowColorId
})
