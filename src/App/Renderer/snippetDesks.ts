import { firstClaudeUrl } from '../../Modules/Claude/renderer'
import type {
  ComparisonDesk,
  FillDesk,
  RowDesk,
  SidebarDesk
} from '../../Modules/Snippets/renderer'
import { useDiffStore } from '../../renderer/src/stores/diffStore.js'
import { useSettingsStore } from '../../renderer/src/stores/settingsStore.js'
import { useUiStore } from '../../renderer/src/stores/uiStore.js'
import { vaultStore } from './vaultStoreRef'

// The legacy stores, by what the library's composables reach. Their own
// types are inferred from JavaScript, so each is named here as it is called.
interface Rows {
  sidebarTags: string[]
  ['prefillFillDates']: boolean
  lastSnippetFill: { snippetId: string | null } | null
  showSidebarNotice(text: string): void
  openMermaid(name: string, code: string): void
}

interface Comparison {
  left: { snippetId?: string | null } | null
  right: { snippetId?: string | null } | null
  showNotice(text: string): void
  receive(side: string, source: object): void
}

const rows = (): Rows => useUiStore()
const comparison = (): Comparison => useDiffStore()
const locale = (): string => String(Reflect.get(useSettingsStore(), 'activeLocale'))

const showNotice = (text: string): void => {
  comparison().showNotice(text)
}

export const sidebarDesk: SidebarDesk = {
  diffTags: () => vaultStore().entries.map((diff) => diff.tags),
  sidebarTags: () => rows().sidebarTags,
  setSidebarTags: (tags): void => {
    rows().sidebarTags = tags
  }
}

export const fillDesk: FillDesk = {
  shouldPrefillDates: () => rows().prefillFillDates,
  locale,
  copyText: (text) => window.api.copyText(text),
  showNotice,
  noteFill: (snippetId): void => {
    rows().lastSnippetFill = { snippetId }
  }
}

export const rowDesk: RowDesk = {
  isCopied: async (text) => (await window.api.copyText(text)).ok,
  showNotice,
  showSidebarNotice: (text): void => {
    rows().showSidebarNotice(text)
  },
  openMermaid: (name, code): void => {
    rows().openMermaid(name, code)
  },
  isLinkOpened: async (url) => (await window.api.openLink(url))['error'] === undefined,
  claudeLinkIn: (content) => firstClaudeUrl(content),
  openClaudeLink: (url) => window.api.openClaudeLink(url)
}

export const comparisonDesk: ComparisonDesk = {
  snippetIdOf: (side) => comparison()[side]?.snippetId ?? null,
  receive: (side, source): void => {
    comparison().receive(side, source)
  }
}
