import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSnippetStore } from '../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useVaultStore } from '../../../src/App/RendererProcess/Vault/useVaultStore'
import { t } from '../../../src/Shared/Ui/Locale/t'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'
import { activeTab, freshDesk, pairOf, removeMain } from './desk'
import { useHomeActions } from './subject'

beforeEach(() => {
  freshDesk()
})
afterEach(() => {
  removeMain()
})

const receivedDiffId = async (): Promise<string> =>
  (await useVaultStore().receive({
    name: 'From Ada',
    payload: pairOf('a.txt', 'b.txt'),
    createdAt: Date.now(),
    expiresAt: Date.now() + 3_600_000,
    from: 'ab:cd:ef'
  })) ?? ''

describe('useHomeActions', () => {
  it('opens a saved or received diff in a tab', async () => {
    const id = await receivedDiffId()
    await useHomeActions().openItem({ kind: 'received', id })
    expect(activeTab()).toMatchObject({ entryId: id, diffSaved: true })
    expect(useDiffStore().right).toMatchObject({ name: 'b.txt' })
  })

  it('says so when a diff can no longer be opened', async () => {
    const notice = vi.spyOn(useDiffStore(), 'showNotice')
    await useHomeActions().openItem({ kind: 'diff', id: 'gone' })
    expect(notice).toHaveBeenCalledOnce()
    expect(notice).toHaveBeenCalledWith(t('savedDiffRow.expiredOrUndecryptable'))
  })

  it('opens a snippet in its editor', async () => {
    await useHomeActions().openItem({ kind: 'snippet', id: 's1' })
    expect(useSnippetStore().editingSnippet).toEqual({ id: 's1' })
  })

  it('runs a tool through the command registry', async () => {
    await useHomeActions().openItem({ kind: 'tool', id: 'json', action: 'tools-json' })
    expect(useUiStore().textTool).toBe('json')
  })

  it('asks before deleting a snippet, a saved diff or a received one', () => {
    const { deleteItem } = useHomeActions()
    deleteItem({ kind: 'snippet', id: 's1', name: 'Note' })
    expect(useSnippetStore().pendingDelete).toEqual({ type: 'snippet', id: 's1', name: 'Note' })
    deleteItem({ kind: 'received', id: 'r1', name: 'From Ada' })
    expect(useVaultStore().pendingDelete).toEqual({ id: 'r1', name: 'From Ada' })
    deleteItem({ kind: 'diff', id: 'd1', name: 'Nightly' })
    expect(useVaultStore().pendingDelete).toEqual({ id: 'd1', name: 'Nightly' })
  })

  it('never deletes a tool', () => {
    useHomeActions().deleteItem({ kind: 'tool', id: 'json', name: 'JSON' })
    expect(useSnippetStore().pendingDelete).toBeNull()
    expect(useVaultStore().pendingDelete).toBeNull()
  })
})
