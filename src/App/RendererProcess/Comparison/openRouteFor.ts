import { tabsFullMessage } from '../../../Modules/Cli/renderer'
import {
  type ComparisonStore,
  type OpenedDraft,
  type OpenRoute,
  type OpenRoutePorts,
  createOpenRoute
} from '../../../Modules/Comparison/renderer'
import { EXPLICIT_LANGUAGES } from '../../../Modules/Snippets/renderer'
import { MAX_TABS } from '../../../Modules/Tabs/renderer'
import { comparisonFiles } from './comparisonOutlets'

// A tab, by what the route reads of it.
interface Tab {
  readonly kind?: string
  readonly title?: string
  readonly ['openWith']?: boolean
  readonly snippet?: {
    readonly initial?: {
      readonly openedPath?: string | undefined
      readonly initialName?: string | undefined
    } | null
  }
}

interface Tabs {
  readonly activeTab?: Tab | null
  readonly tabs: readonly Tab[]
  canHost: (isTransient: boolean) => boolean
  newTab: () => void
  markActiveOpenWith: (isMarked: boolean) => void
  openSnippet: (draft: OpenedDraft, name: string) => unknown
}

// The stores a command is run with.
export interface RouteStores {
  readonly diff: ComparisonStore
  readonly tabs: Tabs
  readonly openWith: { ask: OpenRoutePorts['ask'] }
}

const openedPathOf = (tab: Tab): string => tab.snippet?.initial?.openedPath ?? ''

// The tab goes by its title, or by the name its file was opened under.
function tabName(tab: Tab): string {
  const title = tab.title ?? ''
  return title === '' ? (tab.snippet?.initial?.initialName ?? '') : title
}

function openedFileOf(tabs: Tabs): { name: string; path: string } | null {
  const tab = tabs.tabs.findLast((one) => one.kind === 'snippet' && openedPathOf(one) !== '')
  return tab ? { name: tabName(tab), path: openedPathOf(tab) } : null
}

const portsOf = ({ diff, tabs, openWith }: RouteStores): OpenRoutePorts => ({
  comparison: () => diff,
  files: comparisonFiles,
  tabs: {
    canHost: () => tabs.canHost(false),
    newTab: (): void => {
      tabs.newTab()
    },
    markOpenWith: (): void => {
      tabs.markActiveOpenWith(true)
    },
    isOpenWithTab: () => tabs.activeTab?.openWith === true,
    openedFile: () => openedFileOf(tabs),
    openSnippet: (draft, name): void => {
      tabs.openSnippet(draft, name)
    }
  },
  ask: async (prompt) => openWith.ask(prompt),
  offeredLanguages: EXPLICIT_LANGUAGES,
  tabsFullMessage: (files) => tabsFullMessage(files, MAX_TABS)
})

const routes = new WeakMap<Tabs, OpenRoute>()

// The route of files opened from outside, for the stores a command runs
// with. One route for one tabs store: its queue is what keeps two files
// opened together from taking two tabs.
export function openRouteFor(stores: RouteStores): OpenRoute {
  const route = routes.get(stores.tabs) ?? createOpenRoute(portsOf(stores))
  routes.set(stores.tabs, route)
  return route
}
