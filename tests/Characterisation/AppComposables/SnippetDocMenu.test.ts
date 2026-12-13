import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useLanStore } from '../../../src/App/RendererProcess/LAN/useLanStore'
import { useShareStore } from '../../../src/App/RendererProcess/Sharing/useShareStore'
import { t } from '../../../src/Shared/Ui/Locale/t'
import { freshDesk, installMain, removeMain, settle } from './desk'
import { type DocMenuProps, loadSnippetDocMenu, useSnippetDocMenu } from './subject'

type CopyChannel = (name: string, content: string) => Promise<object>
type Emit = (event: string) => void

const copied = { channel: vi.fn<CopyChannel>() }

beforeEach(() => {
  copied.channel = vi.fn<CopyChannel>(async (name) => Promise.resolve({ ok: true, name }))
  freshDesk({ copyAsFile: copied.channel, canCopyAsFile: async () => Promise.resolve(true) })
})
afterEach(() => {
  removeMain()
})

const propsOf = (over: Partial<DocMenuProps> = {}): DocMenuProps => ({
  name: 'Deploy notes',
  content: 'kind: Deployment',
  language: 'yaml',
  snippetId: 's1',
  secret: false,
  hasContent: true,
  canRepair: false,
  ...over
})

const actionsOf = (props: DocMenuProps): string[] =>
  useSnippetDocMenu(props, vi.fn<Emit>()).items.value.map((entry) => entry.action)

const setLanOnline = (isOnline: boolean): void => {
  Object.assign(useLanStore(), { isEnabled: true, isOnline })
}

const shutFlagsOf = (props: DocMenuProps): unknown[] =>
  useSnippetDocMenu(props, vi.fn<Emit>()).items.value.map((entry) => entry.disabled)

describe('the snippet document’s menu', () => {
  it('offers history, copy and export for a saved snippet', () => {
    const [history, copy, exported] = useSnippetDocMenu(propsOf(), vi.fn<Emit>()).items.value
    expect([history, copy]).toEqual([
      { action: 'history', label: t('snippetEditorActions.history'), icon: 'clock' },
      {
        action: 'copy-file',
        label: t('snippetEditorActions.copyAsFile'),
        icon: 'clipboard',
        disabled: false
      }
    ])
    expect(exported).toMatchObject({
      action: 'save-file',
      label: t('snippetEditorActions.saveAsFile'),
      icon: 'save',
      disabled: false
    })
    expect(exported?.keys).toMatch(/^(Cmd|Ctrl)\+Alt\+S$/)
  })

  it('has no history for a snippet not saved yet', () => {
    expect(actionsOf(propsOf({ snippetId: null }))).toEqual(['copy-file', 'save-file'])
  })

  it('offers repair for a diagram only, open where it can be repaired', () => {
    expect(actionsOf(propsOf({ language: 'mermaid' }))).toEqual([
      'history',
      'repair',
      'copy-file',
      'save-file'
    ])
    const repairOf = (canRepair: boolean): unknown =>
      useSnippetDocMenu(propsOf({ language: 'mermaid', canRepair }), vi.fn<Emit>()).items.value[1]
    expect([repairOf(true), repairOf(false)]).toEqual([
      {
        action: 'repair',
        label: t('snippetEditorActions.repair'),
        icon: 'wrench',
        disabled: false
      },
      { action: 'repair', label: t('snippetEditorActions.repair'), icon: 'wrench', disabled: true }
    ])
  })

  it('offers sharing on the network for a saved snippet while sharing is live', () => {
    setLanOnline(true)
    expect(actionsOf(propsOf())).toEqual(['history', 'share', 'copy-file', 'save-file'])
    expect(actionsOf(propsOf({ snippetId: null }))).toEqual(['copy-file', 'save-file'])
    setLanOnline(false)
    expect(actionsOf(propsOf())).toEqual(['history', 'copy-file', 'save-file'])
  })

  it('shuts share, copy and export on a secret or empty snippet', () => {
    setLanOnline(true)
    expect(shutFlagsOf(propsOf({ secret: true }))).toEqual([undefined, true, true, true])
    expect(shutFlagsOf(propsOf({ hasContent: false }))).toEqual([undefined, true, true, true])
  })

  it('drops Copy as file where the platform cannot carry a file', async () => {
    installMain({ canCopyAsFile: async () => Promise.resolve(false) })
    const useFresh = await loadSnippetDocMenu()
    const menu = useFresh(propsOf(), vi.fn<Emit>())
    await settle()
    expect(menu.items.value.map((entry) => entry.action)).toEqual(['history', 'save-file'])
  })
})

describe('what the menu does', () => {
  it('hands history, repair and export to the editor', () => {
    const emit = vi.fn<Emit>()
    const { onAction } = useSnippetDocMenu(propsOf(), emit)
    for (const action of ['history', 'repair', 'save-file']) onAction(action)
    expect(emit.mock.calls).toEqual([['history'], ['repair'], ['saveAsFile']])
  })

  it('copies the snippet as a file named from its title and language', async () => {
    await useSnippetDocMenu(propsOf(), vi.fn<Emit>()).onAction('copy-file')
    expect(copied.channel).toHaveBeenCalledWith('Deploy-notes.yml', 'kind: Deployment')
    expect(useDiffStore().notice).toBe(t('snippetEditorActions.copiedAsFile'))
  })

  it('copies nothing of a secret snippet, and says why', async () => {
    await useSnippetDocMenu(propsOf({ secret: true }), vi.fn<Emit>()).onAction('copy-file')
    expect(copied.channel).not.toHaveBeenCalled()
    expect(useDiffStore().notice).toBe(t('copyAsFile.secret'))
  })

  it('says only main’s refusal when the copy did not land', async () => {
    copied.channel.mockResolvedValueOnce({ ok: false })
    await useSnippetDocMenu(propsOf(), vi.fn<Emit>()).onAction('copy-file')
    expect(useDiffStore().notice).toBe('Could not copy that as a file.')
  })

  it('opens sharing on the snippet as the editor shows it', () => {
    const emit = vi.fn<Emit>()
    useSnippetDocMenu(propsOf(), emit).onAction('share')
    expect(useShareStore().snippet).toEqual({
      id: 's1',
      name: 'Deploy notes',
      content: 'kind: Deployment',
      language: 'yaml'
    })
    expect(emit).not.toHaveBeenCalled()
  })
})
