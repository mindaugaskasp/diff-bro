import { describe, expect, it } from 'vitest'
import ReplaceDiffDialog from '../../../../../src/Modules/Comparison/Renderer/Components/ReplaceDiffDialog.vue'
import {
  type Side,
  fileAt,
  openComparison
} from '../../../../Characterisation/Comparison/storeSubject'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

type Store = ReturnType<typeof openComparison>['typed']

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

function buttonNamed(label: string): HTMLElement {
  const found = [...document.body.querySelectorAll('button')].find(
    (button) => textOf(button) === label
  )
  if (!found) throw new Error(`no ${label} button`)
  return found
}

function unsavedStore(picks: Side[] = []): Store {
  const { typed: store } = openComparison({ picks })
  store.receive('left', fileAt('a.txt'))
  store.receive('right', fileAt('b.txt'))
  return store
}

const note = (dialog: ReturnType<typeof mountComponent>): string =>
  textOf(dialog.find('.dialog-note'))

describe('ReplaceDiffDialog', () => {
  it('names the side a pick would replace, and cancels the pick', async () => {
    const store = unsavedStore([fileAt('c.txt')])
    await store.pick('right')
    const dialog = mountComponent(ReplaceDiffDialog, { store })
    expect(textOf(dialog.find('h3'))).toBe('Replace current comparison?')
    expect(note(dialog)).toBe(
      'Loading a new right file will discard the comparison you have open (a.txt ↔ b.txt). Save it first if you want to keep it.'
    )
    buttonNamed('Cancel').click()
    expect(store.pendingPick).toBeNull()
  })

  it('replaces with the pick anyway', async () => {
    const store = unsavedStore([fileAt('c.txt')])
    await store.pick('left')
    const dialog = mountComponent(ReplaceDiffDialog, { store })
    expect(note(dialog)).toMatch(/^Loading a new left file /)
    buttonNamed('Replace anyway').click()
    await dialog.settle()
    expect(store.left?.name).toBe('c.txt')
  })

  it('saves first before a pick', async () => {
    const store = unsavedStore([fileAt('c.txt')])
    await store.pick('left')
    const dialog = mountComponent(ReplaceDiffDialog, { store })
    buttonNamed('Save first').click()
    await dialog.settle()
    expect(store.pendingPick).toBeNull()
  })

  it('names two incoming files, and replaces both anyway', async () => {
    const store = unsavedStore()
    await store.dropFiles([fileAt('c.txt'), fileAt('d.txt')])
    const dialog = mountComponent(ReplaceDiffDialog, { store })
    expect(note(dialog)).toMatch(/^Loading two new files /)
    buttonNamed('Replace anyway').click()
    await dialog.settle()
    expect([store.left?.name, store.right?.name]).toEqual(['c.txt', 'd.txt'])
  })

  it('names one incoming file, and saves first or cancels from the header', async () => {
    const store = unsavedStore()
    await store.dropFiles([fileAt('c.txt')])
    const dialog = mountComponent(ReplaceDiffDialog, { store })
    expect(note(dialog)).toMatch(/^Loading a new file /)
    buttonNamed('Save first').click()
    await dialog.settle()
    await store.dropFiles([fileAt('c.txt')])
    dialog.find('button.dialog-close').click()
    expect(store.pendingReplace).toBeNull()
  })

  it('marks a side not loaded with a question mark', () => {
    const { typed: store } = openComparison()
    store.receive('right', fileAt('b.txt'))
    const dialog = mountComponent(ReplaceDiffDialog, { store })
    expect(dialog.find('code').textContent).toBe('? ↔ b.txt')
  })
})
