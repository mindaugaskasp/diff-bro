import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useImageExportStore } from '../../../../src/App/RendererProcess/ImageExport/useImageExportStore'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import SavedDiffRow from '../../../../src/App/RendererProcess/Vault/SavedDiffRow.vue'
import { countdownClock } from '../../../../src/App/RendererProcess/Vault/countdownClock'
import { useStorageFolder } from '../../../../src/App/RendererProcess/Vault/useStorageFolder'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import { ROW_REORDER_KEY } from '../../../../src/Shared/Ui/Row/rowReorderKey'
import {
  type Mounted,
  type MountOptions,
  type PropsOf,
  mountComponent
} from '../../../Shared/Ui/mountComponent'
import { savedDiffOf } from './savedDiffOf'
import type { RowReorderPart } from '../../../../src/Shared/Ui/Row/RowReorderPart'

type Shown = Mounted<PropsOf<typeof SavedDiffRow>>

const HOUR = 3_600_000
const EXPIRED_NOTICE = 'This saved diff has expired or could not be decrypted.'

type Opened = Awaited<ReturnType<Window['api']['openText']>>

interface Bridge {
  readonly revealed: string[]
  readonly api: NonNullable<MountOptions['api']>
}

function bridgeOf(opened: Opened): Bridge {
  const revealed: string[] = []
  return {
    revealed,
    api: {
      openText: (): Promise<Opened> => Promise.resolve(opened),
      thawView: () => Promise.resolve({ ok: true, value: null }),
      storeReveal: (name): Promise<Record<string, never>> => {
        revealed.push(name)
        return Promise.resolve({})
      },
      dataDirGet: (): Promise<{ dir: string }> => Promise.resolve({ dir: '/home/ana/diffbro' })
    }
  }
}

const LOCKED = bridgeOf({ ok: false, error: 'vault-key-unavailable' })

beforeEach(() => {
  localStorage.clear()
})

function mountRow(
  changes: Partial<SavedDiff> = {},
  options: MountOptions = { api: LOCKED.api },
  seed: () => void = (): void => undefined
): Shown {
  const pinia = createPinia()
  setActivePinia(pinia)
  seed()
  const vault = useVaultStore()
  vault.entries = [savedDiffOf('d1', { name: 'Release', ...changes })]
  const [entry] = vault.entries
  if (!entry) throw new Error('the vault holds no diff')
  return mountComponent(SavedDiffRow, { entry }, { ...options, pinia })
}

const tipOf = (mounted: Shown, selector: string): string | undefined =>
  mounted.find(selector).dataset['tip']

const actionsOf = (mounted: Shown): (string | null)[] =>
  mounted.findAll('.diffacts button').map((act) => act.getAttribute('aria-label'))

describe('SavedDiffRow, a diff of your own', () => {
  it('reads as a plain kept diff, with your actions on it', () => {
    const mounted = mountRow()
    expect(mounted.find('li.diff').className).toBe('diff')
    expect(mounted.find('.row-well').dataset['hue']).toBe('diff')
    expect(tipOf(mounted, '.row-well')).toBe('Plain text comparison')
    expect(tipOf(mounted, '.star')).toBe('Pin')
    expect(mounted.findAll('.state-chip, .new-badge, .from')).toEqual([])
    expect(mounted.find('[aria-label="Share as sealed file"]')).not.toBeNull()
  })

  it('names its format and how long it has left', async () => {
    const expiresAt = Date.now() + 3 * HOUR
    const mounted = mountRow({ format: 'json', expiresAt })
    countdownClock.value = expiresAt - (2 * HOUR + 90_000)
    await mounted.settle()
    expect(tipOf(mounted, '.row-well')).toBe('Format: json')
    expect(mounted.find('.row-kind').textContent).toBe('JSON · 2h left')
    expect(mounted.findAll('.state-chip')).toEqual([])
    expect(mounted.find('.name').parentElement?.children).toHaveLength(1)
  })

  it('turns loud in the last stretch, and says when it has expired', async () => {
    const expiresAt = Date.now() + HOUR
    const mounted = mountRow({ expiresAt })
    countdownClock.value = expiresAt - 5 * 60_000
    await mounted.settle()
    expect(mounted.find('.row-meta .state-chip').className).toBe('state-chip soon')
    expect(mounted.find('.state-chip').textContent).toBe('5m left')
    expect(mounted.find('.row-kind').textContent).toBe('Plain text')
    countdownClock.value = expiresAt
    await mounted.settle()
    expect(mounted.find('.state-chip').className).toBe('state-chip expired')
  })

  it('stars and unstars itself', async () => {
    const mounted = mountRow({ favorite: true })
    expect(mounted.find('li.diff').classList.contains('favorite')).toBe(true)
    expect(tipOf(mounted, '.star')).toBe('Unpin')
    expect(mounted.find('.star').getAttribute('aria-label')).toBe('Unpin')
    mounted.find('.star').click()
    await mounted.settle()
    expect(useVaultStore().entries[0]?.favorite).toBe(false)
    expect(mounted.find('.star').getAttribute('aria-label')).toBe('Pin')
  })

  it('asks to retag and share itself, and keeps Delete and the folder off the row', () => {
    const mounted = mountRow()
    mounted.find('[aria-label="Edit tags"]').click()
    mounted.find('[aria-label="Share as sealed file"]').click()
    expect(useVaultStore().pendingRetag).toEqual({ id: 'd1', name: 'Release', tags: [] })
    expect(useShareStore().entryId).toBe('d1')
    expect(actionsOf(mounted)).toEqual(['Export as image', 'Edit tags', 'Share as sealed file'])
  })

  it('offers no image of a spreadsheet', () => {
    expect(actionsOf(mountRow({ format: 'excel' }))).toEqual(['Edit tags', 'Share as sealed file'])
  })

  it('exports the diff as an image, saying so when it cannot be opened', async () => {
    const mounted = mountRow()
    mounted.find('[aria-label="Export as image"]').click()
    await vi.waitFor(() => {
      expect([useDiffStore().notice, useImageExportStore().isTaking]).toEqual([
        EXPIRED_NOTICE,
        false
      ])
    })
  })
})

describe('SavedDiffRow, its menu', () => {
  it('opens where the row was pressed', () => {
    const mounted = mountRow()
    mounted
      .find('li.diff')
      .dispatchEvent(new MouseEvent('contextmenu', { clientX: 12, clientY: 34, cancelable: true }))
    expect(useUiStore().rowMenu).toEqual({ kind: 'diff', id: 'd1', x: 12, y: 34 })
  })
})

describe('SavedDiffRow, a diff someone sent', () => {
  it('names the sender and its verified signature, without your own actions', () => {
    const mounted = mountRow({ from: 'Ana' })
    expect(mounted.find('li.diff').classList.contains('external')).toBe(true)
    expect(mounted.find('.row-well').dataset['hue']).toBe('received')
    expect(mounted.find('.from').textContent).toBe('from Ana')
    expect(mounted.findAll('.trust-mark')).toHaveLength(1)
    expect(mounted.findAll('[aria-label="Share as sealed file"], [aria-haspopup]')).toEqual([])
  })

  it('exports as an image straight from the row', async () => {
    const mounted = mountRow({ from: 'Ana' })
    mounted.find('[aria-label="Export as image"]').click()
    await vi.waitFor(() => {
      expect([useDiffStore().notice, useImageExportStore().isTaking]).toEqual([
        EXPIRED_NOTICE,
        false
      ])
    })
  })

  it('offers no image of a spreadsheet', () => {
    const mounted = mountRow({ from: 'Ana', format: 'excel' })
    expect(mounted.findAll('[aria-label="Export as image"]')).toEqual([])
  })
})

describe('SavedDiffRow, opened', () => {
  it('opens in a tab named for it', async () => {
    const bridge = bridgeOf({ ok: true, value: JSON.stringify({ mode: 'paste' }) })
    const mounted = mountRow({}, { api: bridge.api })
    mounted.find('.stack').click()
    await mounted.settle()
    expect(useTabsStore().activeTab?.entryId).toBe('d1')
  })

  it('says so when it cannot be opened', async () => {
    const mounted = mountRow()
    mounted.find('.stack').click()
    await mounted.settle()
    expect(useDiffStore().notice).toBe(EXPIRED_NOTICE)
  })

  it('names the folder it is kept in, once main says where', async () => {
    const mounted = mountRow()
    await mounted.settle()
    useStorageFolder().value = '/home/ana/diffbro'
    await mounted.settle()
    expect(tipOf(mounted, '.stack')).toBe('Open "Release"\nSaved in /home/ana/diffbro')
  })

  it('names the sender, and no folder while main has not said one', async () => {
    const mounted = mountRow({ from: 'Ana' })
    await mounted.settle()
    useStorageFolder().value = ''
    await mounted.settle()
    expect(tipOf(mounted, '.stack')).toBe('Open "Release" (from Ana)')
  })
})

describe('SavedDiffRow, in a tag section', () => {
  it('leaves out the tags its section already names', () => {
    setActivePinia(createPinia())
    const vault = useVaultStore()
    vault.entries = [savedDiffOf('d1', { name: 'Bump', tags: ['backend', 'xml'] })]
    const [entry] = vault.entries
    if (!entry) throw new Error('the vault holds no diff')
    const words = (section: string): string[] =>
      [
        ...mountComponent(
          SavedDiffRow,
          { entry, section },
          { api: LOCKED.api }
        ).root.querySelectorAll('.tw-label')
      ].map((label) => label.textContent)
    expect(words('')).toEqual(['backend', 'xml'])
    expect(words('backend/xml')).toEqual([])
  })
})

describe('SavedDiffRow, new and moved', () => {
  it('wears the new badge until it is pressed', async () => {
    const mounted = mountRow({}, { api: LOCKED.api }, () => {
      useUiStore().lastCreatedRowId = 'd1'
      useUiStore().lastMovedRowId = 'd1'
    })
    expect(mounted.find('li.diff').dataset['newRow']).toBe('d1')
    expect(mounted.find('li.diff').className).toBe('diff is-new is-moved')
    mounted.find('.stack').dispatchEvent(new Event('pointerdown'))
    await mounted.settle()
    expect(mounted.findAll('.new-badge')).toEqual([])
  })
})

describe('SavedDiffRow, dragged', () => {
  it('carries its id to the pane and its place to the list it reorders in, by drag or by key', () => {
    const started: unknown[] = []
    const reorder: RowReorderPart = {
      onDragStart: (_moved, row) => started.push(row),
      handlersFor: () => ({}),
      classFor: (group, index) => `in-${group}-${String(index)}`,
      markerFor: () => '',
      onRowKey: (_pressed, row) => started.push(['key', row])
    }
    const pinia = createPinia()
    setActivePinia(pinia)
    const vault = useVaultStore()
    vault.entries = [savedDiffOf('d1')]
    const entry = vault.entries[0] ?? savedDiffOf('missing')
    const mounted = mountComponent(
      SavedDiffRow,
      { entry, group: 'ownActive', index: 3 },
      { pinia, api: LOCKED.api, provide: { [ROW_REORDER_KEY]: reorder } }
    )
    const carried = new Map<string, string>()
    const press = new Event('dragstart')
    Object.defineProperty(press, 'dataTransfer', {
      value: { setData: (format: string, text: string) => carried.set(format, text) }
    })
    mounted.find('li.diff').dispatchEvent(press)
    expect([...carried.values()]).toEqual(['["d1"]'])
    mounted
      .find('li.diff')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true }))
    expect(started).toEqual([
      { group: 'ownActive', index: 3 },
      ['key', { group: 'ownActive', index: 3 }]
    ])
    expect(mounted.find('li.diff').classList.contains('in-ownActive-3')).toBe(true)
  })
})
