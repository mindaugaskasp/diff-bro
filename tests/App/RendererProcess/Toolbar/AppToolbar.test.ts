import { afterEach, describe, expect, it, vi } from 'vitest'
import { useClaudeStore } from '../../../../src/App/RendererProcess/Claude/useClaudeStore'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useConflictsStore } from '../../../../src/App/RendererProcess/Merge/useConflictsStore'
import { useMergeStore } from '../../../../src/App/RendererProcess/Merge/useMergeStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import AppToolbar from '../../../../src/App/RendererProcess/Toolbar/AppToolbar.vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Mounted = ReturnType<typeof mountComponent>

const platform = vi.hoisted(() => ({ isMac: false }))

vi.mock('../../../../src/Shared/Ui/Keyboard/isMac', () => ({
  get isMac(): boolean {
    return platform.isMac
  }
}))

function mountToolbar(): Mounted {
  return mountComponent(AppToolbar, {})
}

function placeBothSides(): void {
  const diff = useDiffStore()
  diff.receive('left', { name: 'a.txt', content: 'one' })
  diff.receive('right', { name: 'b.txt', content: 'two' })
}

function openSnippetTab(): void {
  const tabs = useTabsStore()
  tabs.init()
  tabs.openSnippet({ id: null, initialContent: 'note' }, 'Note')
}

const actionIds = (): (string | undefined)[] =>
  [...document.body.querySelectorAll<HTMLElement>('[data-action]')].map(
    (button) => button.dataset['action']
  )

afterEach(() => {
  platform.isMac = false
})

describe('AppToolbar', () => {
  it('draws nothing to act on at the start screen', async () => {
    const mounted = mountToolbar()
    await mounted.settle()
    expect(mounted.findAll('[data-testid="toolbar-present"]')).toEqual([])
    expect(mounted.findAll('[data-testid="toolbar-conflicts"]')).toEqual([])
    expect(mounted.findAll('.zoom-level')).toEqual([])
    expect(mounted.findAll('[data-testid="toolbar-settings"]')).toEqual([])
    expect(mounted.findAll('[aria-haspopup]')).toEqual([])
    expect(actionIds()).toEqual([])
  })

  it.each([
    [
      'one side is loaded',
      (): void => {
        useDiffStore().receive('left', { name: 'a.txt', content: 'one' })
      }
    ],
    [
      'a side is being read',
      (): void => void Object.assign(useDiffStore(), { readingSide: 'left' })
    ],
    [
      'paste mode is on',
      (): void => {
        useDiffStore().togglePasteMode()
      }
    ]
  ])('offers the document actions once %s', async (_case, begin) => {
    const mounted = mountToolbar()
    begin()
    await mounted.settle()
    expect(actionIds()).toContain('save')
  })

  it('keeps the view controls and draws no document action while a merge is open', async () => {
    const mounted = mountToolbar()
    placeBothSides()
    Object.assign(useMergeStore(), { isOpen: true })
    await mounted.settle()
    expect(actionIds()).toEqual(['toggle-paste'])
    expect(mounted.findAll('.group.actions')).toEqual([])
    expect(mounted.findAll('.btn-primary')).toEqual([])
    expect(mounted.findAll('[aria-haspopup]')).toHaveLength(1)
  })

  it('stands paste mode with the view controls, lit while it is on, and none on a saved diff', async () => {
    const mounted = mountToolbar()
    const diff = useDiffStore()
    diff.receive('left', { name: 'a.txt', content: 'one' })
    await mounted.settle()
    const paste = mounted.find('.group:not(.actions) [data-action="toggle-paste"]')
    expect(paste.getAttribute('aria-label')).toBe('Paste mode')
    expect(paste.className).not.toContain('active')
    paste.click()
    await mounted.settle()
    expect(diff.mode).toBe('paste')
    expect(mounted.find('[data-action="toggle-paste"]').className).toContain('active')
    vi.spyOn(diff, 'isSavedDiff').mockReturnValue(true)
    diff.togglePasteMode()
    await mounted.settle()
    expect(mounted.findAll('[data-action="toggle-paste"]')).toEqual([])
  })

  it('offers presentation once both sides are loaded, and presents', async () => {
    const mounted = mountToolbar()
    placeBothSides()
    await mounted.settle()
    mounted.find('[data-testid="toolbar-present"]').click()
    await mounted.settle()
    expect(useUiStore().presenting).toBe(true)
  })

  it('shows the zoom level off the resting size and resets it on click', async () => {
    const mounted = mountToolbar()
    useUiStore().zoomDiff(1)
    await mounted.settle()
    const zoom = mounted.find('.zoom-level')
    expect(zoom.textContent.trim()).toBe('110%')
    zoom.click()
    await mounted.settle()
    expect(useUiStore().diffZoom).toBe(1)
    expect(mounted.findAll('.zoom-level')).toEqual([])
  })

  it('on a snippet hides the zoom, the view options and the document actions', async () => {
    const mounted = mountToolbar()
    useUiStore().zoomDiff(1)
    openSnippetTab()
    await mounted.settle()
    expect(mounted.findAll('.zoom-level')).toEqual([])
    expect(actionIds()).toEqual([])
    expect(mounted.findAll('[data-testid="toolbar-present"]')).toHaveLength(1)
  })

  it('reopens the conflicts list while git walks more than one file', async () => {
    const mounted = mountToolbar()
    const conflicts = useConflictsStore()
    conflicts.begin({ conflicts: [{ state: 'open' }, { state: 'open' }, { state: 'done' }] })
    conflicts.dismiss()
    await mounted.settle()
    const chip = mounted.find('[data-testid="toolbar-conflicts"]')
    expect(chip.textContent.trim()).toBe('2 conflicts left')
    chip.click()
    expect(conflicts.isOpen).toBe(true)
  })

  it('offers no conflicts chip for a single conflicted file', async () => {
    const mounted = mountToolbar()
    useConflictsStore().begin({ conflicts: [{ state: 'open' }] })
    await mounted.settle()
    expect(mounted.findAll('[data-testid="toolbar-conflicts"]')).toEqual([])
  })

  it('drops the save action while the tab reviews a proposal', async () => {
    const mounted = mountToolbar()
    const tabs = useTabsStore()
    tabs.init()
    placeBothSides()
    useClaudeStore().reviewing = { [String(tabs.activeId)]: 'proposal-1' }
    await mounted.settle()
    expect(actionIds()).toContain('share-current')
    expect(actionIds()).not.toContain('save')
  })

  it('carries its own settings button on macOS', async () => {
    platform.isMac = true
    const mounted = mountToolbar()
    await mounted.settle()
    mounted.find('[data-testid="toolbar-settings"]').click()
    expect(useUiStore().showSettingsDialog).toBe(true)
  })
})
