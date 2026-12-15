import { describe, expect, it } from 'vitest'
import type { SnippetEntry } from '../../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import {
  type RowDesk,
  useSnippetRowActions
} from '../../../../../src/Modules/Snippets/Renderer/Row/useSnippetRowActions'
import { t } from '../../../../../src/Shared/Ui/Locale/t'
import { keptSnippet, openLibraryWorld } from '../libraryWorld'

interface DeskLog {
  readonly desk: RowDesk
  readonly notices: string[]
  readonly copied: string[]
  readonly links: string[]
}

function loggedDesk(): DeskLog {
  const notices: string[] = []
  const copied: string[] = []
  const links: string[] = []
  const notice = (text: string): void => {
    notices.push(text)
  }
  const desk: RowDesk = {
    isCopied: (text) => Promise.resolve(copied.push(text) > 0),
    showNotice: notice,
    showSidebarNotice: notice,
    openMermaid: (): void => undefined,
    isLinkOpened: (url) => Promise.resolve(links.push(url) > 0),
    claudeLinkIn: () => null,
    openClaudeLink: () => Promise.resolve(null)
  }
  return { desk, notices, copied, links }
}

function rowActionsOver(
  entry: SnippetEntry,
  texts: Record<string, string> = {}
): DeskLog & {
  readonly actions: ReturnType<typeof useSnippetRowActions>
} {
  const { store } = openLibraryWorld({ entries: [entry], texts })
  const log = loggedDesk()
  const row = (): SnippetEntry => store.entries[0] ?? entry
  return { ...log, actions: useSnippetRowActions(row, store, log.desk) }
}

describe('the buttons of a row a file kept without an id', () => {
  it('copy nothing and say nothing', async () => {
    const { actions, notices, copied } = rowActionsOver(keptSnippet({ name: 'Lost' }))
    await actions.copySnippet()
    expect([...notices, ...copied]).toEqual([])
  })

  it('find no claude.ai link to open', async () => {
    const { actions, notices } = rowActionsOver(keptSnippet({ name: 'Lost' }))
    await actions.openLink()
    expect(notices).toEqual([t('snippetRow.noClaudeLink')])
  })
})

describe('opening a URL snippet', () => {
  it('says nothing once the link opened', async () => {
    const entry = keptSnippet({ id: 'link', name: 'Docs', ['data']: 'url-box' })
    const { actions, notices, links } = rowActionsOver(entry, {
      ['url-box']: 'https://example.com'
    })
    await actions.openUrl()
    expect(links).toEqual(['https://example.com'])
    expect(notices).toEqual([])
  })
})
