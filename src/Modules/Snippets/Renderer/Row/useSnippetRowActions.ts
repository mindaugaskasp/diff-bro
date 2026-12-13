import { t } from '../../../../Shared/Ui/Locale/t'
import { fillVars } from '../../Domain/Template/fillVars'
import { languageOf } from '../../Domain/Language/languageOf'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import type { SnippetStore } from '../Library/SnippetStore'

// What a row's buttons reach of the rest of the window.
export interface RowDesk {
  readonly isCopied: (text: string) => Promise<boolean>
  readonly showNotice: (text: string) => void
  readonly showSidebarNotice: (text: string) => void
  readonly openMermaid: (name: string, code: string) => void
  // Main fences the scheme and confirms.
  readonly isLinkOpened: (url: string) => Promise<boolean>
  // The first claude.ai link in some text; main's allowlist gates opening it.
  readonly claudeLinkIn: (content: string) => string | null
  readonly openClaudeLink: (url: string) => Promise<unknown>
}

export interface SnippetRowActions {
  readonly copySnippet: () => Promise<void>
  readonly viewDiagram: () => Promise<void>
  readonly openUrl: () => Promise<void>
  readonly openLink: () => Promise<void>
}

type Row = () => SnippetEntry

type Copying = Pick<SnippetRowActions, 'copySnippet' | 'viewDiagram'>
type Linking = Pick<SnippetRowActions, 'openUrl' | 'openLink'>

function copying(...[row, store, desk]: [Row, SnippetStore, RowDesk]): Copying {
  const id = (): string | null => row().id ?? null
  return {
    async copySnippet(): Promise<void> {
      const content = await store.load(id())
      if (content === null) return
      const { name } = row()
      if (fillVars(languageOf(row()), content).length > 0) {
        store.askFill({ name, content, snippetId: id() })
      } else if (await desk.isCopied(content)) {
        desk.showSidebarNotice(t('snippetRow.copiedNotice', { name }))
      } else desk.showNotice(t('snippetRow.copyFailed'))
    },
    async viewDiagram(): Promise<void> {
      const code = await store.load(id())
      if (code !== null) desk.openMermaid(row().name, code)
    }
  }
}

function linking(...[row, store, desk]: [Row, SnippetStore, RowDesk]): Linking {
  const content = (): Promise<string | null> => store.load(row().id ?? null)
  return {
    // A URL snippet is the whole link: its first word.
    async openUrl(): Promise<void> {
      const [url = ''] = ((await content()) ?? '').trim().split(/\s+/u)
      const isOpened = url !== '' && (await desk.isLinkOpened(url))
      if (!isOpened) desk.showNotice(t('snippetRow.noOpenableLink'))
    },
    async openLink(): Promise<void> {
      const url = desk.claudeLinkIn((await content()) ?? '')
      if (url === null) desk.showNotice(t('snippetRow.noClaudeLink'))
      else await desk.openClaudeLink(url)
    }
  }
}

// What a snippet row's buttons do, out of the row that draws them. Each
// loads the content when asked: a row holds what is plain, never the text.
export function useSnippetRowActions(
  ...[row, store, desk]: [Row, SnippetStore, RowDesk]
): SnippetRowActions {
  return { ...copying(row, store, desk), ...linking(row, store, desk) }
}
