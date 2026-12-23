import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { openRouteFor } from '../../../../src/App/RendererProcess/Comparison/openRouteFor'
import { useCommands } from '../../../../src/App/RendererProcess/Command/useCommands'
import { useConfigBackupStore } from '../../../../src/App/RendererProcess/Backup/useConfigBackupStore'
import { useConflictsStore } from '../../../../src/App/RendererProcess/Merge/useConflictsStore'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useMergeStore } from '../../../../src/App/RendererProcess/Merge/useMergeStore'
import { useOpenWithStore } from '../../../../src/App/RendererProcess/Comparison/useOpenWithStore'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'

const noop = (): void => undefined

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  const bridge = new Proxy(
    { appVersion: '0.0.0-test' },
    {
      get: (held, name): unknown => {
        const found: unknown = Reflect.get(held, name)
        return found ?? noop
      }
    }
  )
  Reflect.set(window, 'api', bridge)
})

describe('a file of the app’s own, opened from the file manager', () => {
  it('offers an opened public key the way a dropped one is offered', () => {
    const offer = vi.spyOn(useShareStore(), 'receiveDroppedKey').mockResolvedValue()
    useCommands().runCli({ name: 'add-trusted-key', path: '/in/ana.diffbrokey' })
    expect(offer).toHaveBeenCalledWith('/in/ana.diffbrokey')
  })

  it('imports an opened sealed diff the way a dropped one is imported', () => {
    const arrive = vi.spyOn(useShareStore(), 'receiveDroppedDiff').mockResolvedValue()
    useCommands().runCli({ name: 'import-shared-diff', path: '/in/from-ana.diffbro' })
    expect(arrive).toHaveBeenCalledWith('/in/from-ana.diffbro')
  })

  it('does neither when the path is not text', () => {
    const offer = vi.spyOn(useShareStore(), 'receiveDroppedKey').mockResolvedValue()
    const arrive = vi.spyOn(useShareStore(), 'receiveDroppedDiff').mockResolvedValue()
    useCommands().runCli({ name: 'add-trusted-key', path: 7 })
    useCommands().runCli({ name: 'import-shared-diff' })
    expect(offer).not.toHaveBeenCalled()
    expect(arrive).not.toHaveBeenCalled()
  })
})

describe('a launch main forwarded in a shape it never sends', () => {
  it('begins no merge without the conflicted text', () => {
    const begin = vi.spyOn(useConflictsStore(), 'begin')
    const show = vi.spyOn(useMergeStore(), 'begin')
    useCommands().runCli({ name: 'merge', fileName: 'a.txt' })
    expect(begin).not.toHaveBeenCalled()
    expect(show).not.toHaveBeenCalled()
  })

  it('saves no snippet from something that is not a draft', () => {
    const create = vi.spyOn(useSnippetStore(), 'create')
    useCommands().runCli({ name: 'new-snippet', draft: { name: 'x' } })
    expect(create).not.toHaveBeenCalled()
  })

  it('opens no paths when one of them is not text', () => {
    const route = openRouteFor({
      diff: useDiffStore(),
      tabs: useTabsStore(),
      openWith: useOpenWithStore()
    })
    const open = vi.spyOn(route, 'openFromCli').mockResolvedValue(undefined)
    useCommands().runCli({ name: 'open-with', files: ['/a.txt', 3] })
    expect(open).toHaveBeenCalledWith(undefined)
  })

  it('asks for a backup with no path when the path is not text', () => {
    const backup = useConfigBackupStore()
    const open = vi.spyOn(backup, 'open').mockImplementation(noop)
    useCommands().runCli({ name: 'backup', path: 7 })
    expect(backup.pendingPath).toBeNull()
    expect(open).toHaveBeenCalledWith('backup')
  })

  it('reads files that are not a list as none', async () => {
    const tabs = useTabsStore()
    tabs.init()
    const mark = vi.spyOn(tabs, 'markActiveTransient')
    await useCommands().runCli({ name: 'compare', files: 'a.txt' })
    expect(mark).toHaveBeenCalledWith(false)
    expect(useDiffStore().left).toBeNull()
  })
})
