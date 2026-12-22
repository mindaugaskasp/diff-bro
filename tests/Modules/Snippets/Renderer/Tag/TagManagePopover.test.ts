import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import TagManagePopover from '../../../../../src/Modules/Snippets/Renderer/Tag/TagManagePopover.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type TagWorld, openTagWorld } from './tagWorld'

type Props = PropsOf<typeof TagManagePopover>

const ROSE = '#e9687e'
const OCHRE = '#c18f00'
const KEPT = {
  tags: { work: { color: ROSE, rank: 1 }, home: { color: OCHRE, rank: 2 } },
  entries: [{ id: 's1', name: 'Notes', tags: ['work'] }]
}

const UNDER_HEADER = { left: 14, top: 220, bottom: 246 }

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// jsdom lays nothing out: the popover is given a size, the window its own.
function layOut(width: number, height: number): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 0, width, height)
  )
  vi.stubGlobal('innerWidth', 1000)
  vi.stubGlobal('innerHeight', 700)
}

const placeOf = (popover: Mounted<Props>): [string, string] => {
  const { left, top } = popover.find('.manage').style
  return [left, top]
}

interface Managing {
  readonly world: TagWorld
  readonly popover: Mounted<Props>
}

function manage(name = 'work', anchor = UNDER_HEADER): Managing {
  const world = openTagWorld(KEPT)
  const popover = mountComponent(
    TagManagePopover,
    { store: world.store, name, anchor },
    { pinia: world.pinia }
  )
  return { world, popover }
}

const renameField = (popover: Mounted<Props>): HTMLInputElement =>
  popover.find('input.rename', HTMLInputElement)

function typeName(popover: Mounted<Props>, typed: string): void {
  renameField(popover).value = typed
  renameField(popover).dispatchEvent(new Event('input'))
}

const pressedSwatches = (popover: Mounted<Props>): (string | undefined)[] =>
  popover.findAll('.swatch[aria-pressed="true"]').map((swatch) => swatch.dataset['tip'])

const button = (popover: Mounted<Props>, label: string): HTMLElement =>
  popover.findAll('button').find((found) => found.textContent.trim() === label) ??
  document.createElement('button')

describe('TagManagePopover', () => {
  it('opens on the tag’s name, its colour pressed', () => {
    const { popover } = manage()
    expect(renameField(popover).value).toBe('work')
    expect(pressedSwatches(popover)).toEqual([ROSE])
    expect(popover.find('[role="dialog"]').getAttribute('aria-label')).toBe('Manage tag')
  })

  it('opens under the header it was asked from, with the name ready to type over', async () => {
    layOut(270, 160)
    const { popover } = manage()
    await popover.settle()
    expect(placeOf(popover)).toEqual(['14px', '250px'])
    expect(document.activeElement).toBe(renameField(popover))
  })

  it('opens above a header with no room under it, and inside the window', async () => {
    layOut(270, 160)
    const { popover } = manage('work', { left: 900, top: 600, bottom: 626 })
    await popover.settle()
    expect(placeOf(popover)).toEqual(['726px', '436px'])
  })

  it('has an ordinary heading, not small capitals', () => {
    const { popover } = manage()
    expect(popover.find('.manage-head .manage-title').textContent).toBe('Manage tag')
  })

  it('renames on Enter to the trimmed, lower-cased name, and closes', () => {
    const { world, popover } = manage()
    typeName(popover, '  Office ')
    renameField(popover).dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter' }))
    expect(Object.keys(world.store.tags).toSorted()).toEqual(['home', 'office'])
    expect(world.store.entries[0]?.tags).toEqual(['office'])
    expect(popover.emissions('close')).toEqual([[]])
  })

  it('renames nothing for an empty or unchanged name, and still closes', () => {
    const { world, popover } = manage()
    typeName(popover, '   ')
    button(popover, 'Rename').click()
    typeName(popover, 'WORK')
    button(popover, 'Rename').click()
    expect(Object.keys(world.store.tags).toSorted()).toEqual(['home', 'work'])
    expect(world.savesCount()).toBe(0)
    expect(popover.emissions('close')).toEqual([[], []])
  })

  it('recolours the tag from a swatch and stays open', async () => {
    const { world, popover } = manage()
    popover.find(`[aria-label="Use colour ${OCHRE}"]`).click()
    await nextTick()
    expect(world.store.colorOf('work')).toBe(OCHRE)
    expect(pressedSwatches(popover)).toEqual([OCHRE])
    expect(popover.emissions('close')).toEqual([])
  })

  it('asks before deleting the tag, and closes', () => {
    const { world, popover } = manage()
    button(popover, 'Delete tag').click()
    expect(world.store.pendingDelete).toEqual({ type: 'tag', id: 'work', name: 'work' })
    expect(popover.emissions('close')).toEqual([[]])
  })

  it('opens the export on the tag, and closes', () => {
    const { world, popover } = manage()
    button(popover, 'Export…').click()
    expect(world.store.pendingExport).toEqual({ tag: 'work' })
    expect(popover.emissions('close')).toEqual([[]])
  })

  it('closes from its close button and the backdrop, never from a click inside', () => {
    const { popover } = manage()
    popover.find('.manage').click()
    expect(popover.emissions('close')).toEqual([])
    popover.find('.dialog-close').click()
    popover.find('.manage-backdrop').click()
    expect(popover.emissions('close')).toEqual([[], []])
  })

  it('follows another tag when it is opened on one', async () => {
    const { popover } = manage()
    typeName(popover, 'half typed')
    layOut(270, 160)
    await popover.setProps({ name: 'home', anchor: { left: 14, top: 300, bottom: 326 } })
    expect(renameField(popover).value).toBe('home')
    expect(pressedSwatches(popover)).toEqual([OCHRE])
    expect(placeOf(popover)).toEqual(['14px', '330px'])
  })
})
