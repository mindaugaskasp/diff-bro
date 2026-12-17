import { describe, expect, it, vi } from 'vitest'
import { useConfigBackupStore } from '../../../../src/App/RendererProcess/Backup/useConfigBackupStore'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useOpenWithStore } from '../../../../src/App/RendererProcess/Comparison/useOpenWithStore'
import { usePasteToCompareStore } from '../../../../src/App/RendererProcess/Comparison/usePasteToCompareStore'
import { useErrorStore } from '../../../../src/App/RendererProcess/ErrorLog/useErrorStore'
import { useImageExportStore } from '../../../../src/App/RendererProcess/ImageExport/useImageExportStore'
import { useEmailStore } from '../../../../src/App/RendererProcess/Mail/useEmailStore'
import { useConflictsStore } from '../../../../src/App/RendererProcess/Merge/useConflictsStore'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import AppDialogs from '../../../../src/App/RendererProcess/Window/AppDialogs.vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { answeringApi } from './answeringApi'

vi.mock('../../../../src/App/RendererProcess/Comparison/loadMermaid', () => ({
  loadMermaid: (): Promise<object> =>
    Promise.resolve({
      initialize: (): void => undefined,
      render: (): Promise<{ svg: string }> => Promise.resolve({ svg: '<svg></svg>' })
    })
}))

type Shown = ReturnType<typeof mountComponent>

interface Row {
  readonly name: string
  readonly seed: () => void
  readonly shown: string
}

const PICTURE = {
  id: null,
  name: 'a.yaml',
  subject: 'diff' as const,
  previewUrl: 'data:image/png;base64,',
  width: 10,
  height: 10,
  hiddenColumns: 0
}

const ROWS: readonly Row[] = [
  {
    name: 'save',
    seed: (): void => {
      useDiffStore().showSaveDialog = true
    },
    shown: 'Save diff'
  },
  {
    name: 'replace',
    seed: (): void => {
      useDiffStore().pendingReplace = ['a.yaml', 'b.yaml']
    },
    shown: 'Replace current comparison?'
  },
  {
    name: 'replace one side',
    seed: (): void => {
      useDiffStore().pendingPick = { side: 'left', file: { name: 'a.yaml', content: 'a' } }
    },
    shown: 'Replace current comparison?'
  },
  {
    name: 'share a saved diff',
    seed: (): void => {
      useShareStore().entryId = 'diff-1'
    },
    shown: 'Share diff — one-time setup'
  },
  {
    name: 'share a draft',
    seed: (): void => {
      useShareStore().draft = { name: 'draft' }
    },
    shown: 'Share diff — one-time setup'
  },
  {
    name: 'share a snippet',
    seed: (): void => {
      useShareStore().snippet = { name: 'snippet' }
    },
    shown: 'Share diff — one-time setup'
  },
  {
    name: 'send failed',
    seed: (): void => {
      useShareStore().sendFailure = {
        names: ['Ana'],
        fingerprints: ['AB12'],
        isSnippet: false,
        draft: null,
        entryId: null
      }
    },
    shown: 'Couldn’t send'
  },
  {
    name: 'email',
    seed: (): void => {
      useEmailStore().draft = { recipientFps: [], to: [] }
    },
    shown: 'Email this diff'
  },
  {
    name: 'picture',
    seed: (): void => {
      useImageExportStore().picture = PICTURE
    },
    shown: 'Export as image'
  },
  {
    name: 'trusted keys',
    seed: (): void => {
      useShareStore().isTrustedOpen = true
    },
    shown: 'Trusted keys'
  },
  {
    name: 'remove a key',
    seed: (): void => {
      useShareStore().pendingRemoval = { fingerprint: 'AB12', label: 'Ana', email: null }
    },
    shown: 'Remove trusted key?'
  },
  {
    name: 'share my key',
    seed: (): void => {
      useShareStore().isKeyDialogOpen = true
    },
    shown: 'Share my public key'
  },
  {
    name: 'rotate',
    seed: (): void => {
      useShareStore().isRotateOpen = true
    },
    shown: 'Replace my key'
  },
  {
    name: 'backup',
    seed: (): void => {
      useConfigBackupStore().mode = 'backup'
    },
    shown: 'Back up configuration'
  },
  {
    name: 'settings',
    seed: (): void => {
      useUiStore().showSettingsDialog = true
    },
    shown: 'Settings'
  },
  {
    name: 'palette',
    seed: (): void => {
      useUiStore().showCommandPalette = true
    },
    shown: 'Command palette'
  },
  {
    name: 'add a key',
    seed: (): void => {
      useShareStore().pendingKey = {
        key: { format: 'f', sign: 's', box: 'b' },
        fingerprint: 'AB12',
        label: 'Ana',
        vouchedBy: null
      }
    },
    shown: 'Add trusted key'
  },
  {
    name: 'tool',
    seed: (): void => {
      useUiStore().textTool = 'base64'
    },
    shown: 'Base64'
  },
  {
    name: 'crypt',
    seed: (): void => {
      useUiStore().showCryptDialog = true
    },
    shown: 'Encrypt / decrypt text'
  },
  {
    name: 'export snippets',
    seed: (): void => {
      useSnippetStore().pendingExport = { all: true }
    },
    shown: 'Export all snippets'
  },
  {
    name: 'import snippets',
    seed: (): void => {
      useSnippetStore().isImportPending = true
    },
    shown: 'Import snippets'
  },
  {
    name: 'delete a snippet',
    seed: (): void => {
      useSnippetStore().pendingDelete = { type: 'snippet', id: 'sn-1', name: 'Notes' }
    },
    shown: 'Delete snippet?'
  },
  {
    name: 'fill a snippet',
    seed: (): void => {
      useSnippetStore().pendingFill = { name: 'Notes', content: 'Hi {name}' }
    },
    shown: 'Fill in — Notes'
  },
  {
    name: 'delete a diff',
    seed: (): void => {
      useVaultStore().pendingDelete = { id: 'diff-1', name: 'a.yaml' }
    },
    shown: 'Delete saved diff?'
  },
  {
    name: 'retag a diff',
    seed: (): void => {
      useVaultStore().pendingRetag = { id: 'diff-1', name: 'a.yaml', tags: [] }
    },
    shown: 'Edit tags'
  },
  {
    name: 'close tabs',
    seed: (): void => {
      useTabsStore().init()
      useTabsStore().pendingClose = [useTabsStore().activeId ?? '']
    },
    shown: 'Close comparison?'
  },
  {
    name: 'make room',
    seed: (): void => {
      useTabsStore().pendingEvict = {
        id: 'tab-new',
        snapshot: useDiffStore().snapshot(),
        options: undefined
      }
    },
    shown: 'Make room?'
  },
  {
    name: 'error',
    seed: (): void => {
      useErrorStore().visible = true
    },
    shown: 'Something went wrong'
  },
  {
    name: 'paste',
    seed: (): void => {
      usePasteToCompareStore().prompt = 'enter'
    },
    shown: 'Paste detected'
  },
  {
    name: 'cli blocked',
    seed: (): void => {
      useDiffStore().cliBlocked = 'All tabs are in use'
    },
    shown: 'No free tab'
  },
  {
    name: 'conflicts',
    seed: (): void => {
      useConflictsStore().isOpen = true
    },
    shown: 'Merge conflicts'
  },
  {
    name: 'open with',
    seed: (): void => {
      useOpenWithStore().prompt = { previous: 'a.yaml', next: 'b.yaml' }
    },
    shown: 'Compare with a.yaml?'
  }
]

async function mountDialogs(): Promise<Shown> {
  const mounted = mountComponent(AppDialogs, {}, { api: answeringApi() })
  await mounted.settle()
  return mounted
}

const dialogNames = (mounted: Shown): (string | null)[] =>
  mounted.findAll('[role="dialog"]').map((dialog) => dialog.getAttribute('aria-label'))

describe('AppDialogs', () => {
  it('shows no dialog while nothing asks for one', async () => {
    expect(dialogNames(await mountDialogs())).toEqual([])
  })

  it.each(ROWS)('opens the $name dialog for its state', async ({ seed, shown }) => {
    const mounted = await mountDialogs()
    seed()
    await mounted.settle()
    await vi.waitFor(() => {
      expect(dialogNames(mounted)).toEqual([shown])
    })
  })
})

describe('AppDialogs, answered', () => {
  it('offers the way out of presentation while presenting', async () => {
    const mounted = await mountDialogs()
    useUiStore().presenting = true
    await mounted.settle()
    expect(mounted.findAll('.present-exit')).toHaveLength(1)
  })

  it('closes the keyboard shortcuts', async () => {
    const mounted = await mountDialogs()
    useUiStore().showShortcutsDialog = true
    await mounted.settle()
    expect(dialogNames(mounted)).toEqual(['Keyboard shortcuts'])
    mounted.find('.dialog-close').click()
    expect(useUiStore().showShortcutsDialog).toBe(false)
  })

  it('opens a diagram in the viewer, and closes it on Escape', async () => {
    const mounted = await mountDialogs()
    useUiStore().openMermaid('Flow', 'graph TD; A-->B')
    await mounted.settle()
    expect(mounted.find('.viewer-backdrop .title').textContent).toBe('Flow')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(useUiStore().mermaidView).toBeNull()
  })

  it.each(['snippet', 'diff'] as const)('opens a %s row’s menu, and lets it go', async (kind) => {
    const mounted = await mountDialogs()
    useUiStore().rowMenu = { kind, id: 'row-1', x: 10, y: 10 }
    await mounted.settle()
    expect(mounted.findAll('.rcm-backdrop')).toHaveLength(1)
    mounted.find('.rcm-backdrop').dispatchEvent(new Event('pointerdown'))
    expect(useUiStore().rowMenu).toBeNull()
  })

  it('pastes the clipboard into the comparison once asked', async () => {
    const mounted = mountComponent(
      AppDialogs,
      {},
      { api: answeringApi({ readText: (): Promise<string> => Promise.resolve('pasted') }) }
    )
    useDiffStore().mode = 'paste'
    usePasteToCompareStore().prompt = 'enter'
    await mounted.settle()
    mounted.find('.dialog-actions .btn-primary').click()
    await mounted.settle()
    expect(useDiffStore().pasteLeft).toBe('pasted')
    expect(usePasteToCompareStore().prompt).toBeNull()
  })

  it('overwrites the left side once that is agreed to', async () => {
    const mounted = await mountDialogs()
    useDiffStore().mode = 'paste'
    Object.assign(usePasteToCompareStore(), { prompt: 'overwrite', pendingText: 'newer' })
    await mounted.settle()
    mounted.find('.dialog-actions .btn-primary').click()
    expect(useDiffStore().pasteLeft).toBe('newer')
  })

  it('drops the paste prompt on cancel', async () => {
    const mounted = await mountDialogs()
    usePasteToCompareStore().prompt = 'enter'
    await mounted.settle()
    mounted.find('.dialog-actions .btn-ghost').click()
    expect(usePasteToCompareStore().prompt).toBeNull()
  })

  it('answers whether an opened file is compared', async () => {
    const mounted = await mountDialogs()
    const choice = useOpenWithStore().ask({ previous: 'a.yaml', next: 'b.yaml' })
    await mounted.settle()
    mounted.find('.dialog-actions .btn-primary').click()
    expect(await choice).toBe('compare')
  })
})
