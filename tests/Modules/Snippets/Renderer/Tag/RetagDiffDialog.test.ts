import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import RetagDiffDialog from '../../../../../src/Modules/Snippets/Renderer/Tag/RetagDiffDialog.vue'
import { type Mounted, type PropsOf, mountComponent } from '../../../../Shared/Ui/mountComponent'
import { openTagWorld } from './tagWorld'

type Props = PropsOf<typeof RetagDiffDialog>

const KNOWN = { work: { color: '#e9687e', rank: 1 } }
interface Pending {
  readonly name: string
  readonly tags: readonly string[]
}

const PENDING: Pending = { name: 'Release notes', tags: ['work'] }

function mountDialog(pending: Pending | null = PENDING): Mounted<Props> {
  const { store, pinia } = openTagWorld({ tags: KNOWN })
  return mountComponent(RetagDiffDialog, { store, pending }, { pinia })
}

const button = (dialog: Mounted<Props>, label: string): HTMLElement =>
  dialog.findAll('button').find((found) => found.textContent.trim() === label) ??
  document.createElement('button')

async function addTag(dialog: Mounted<Props>, typed: string): Promise<void> {
  const input = dialog.find('input.taginput', HTMLInputElement)
  input.value = typed
  input.dispatchEvent(new Event('input'))
  await nextTick()
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }))
  await nextTick()
}

describe('RetagDiffDialog', () => {
  it('stays closed while no diff waits to be retagged', () => {
    const dialog = mountDialog(null)
    expect(dialog.findAll('.dialog')).toEqual([])
  })

  it('names the diff, over a field holding its tags', () => {
    const dialog = mountDialog()
    expect(dialog.find('.dialog').textContent).toContain('Edit tags')
    expect(dialog.find('.dialog-note').textContent.trim()).toBe('Tags for “Release notes”.')
    expect(dialog.findAll('.tag-chip').map((chip) => chip.textContent.trim())).toEqual(['work'])
  })

  it('saves the tags with a colour only for the one the library lacks', async () => {
    const dialog = mountDialog()
    await addTag(dialog, 'fresh')
    button(dialog, 'Save tags').click()
    const [[tags, colors] = []] = dialog.emissions('save')
    expect(tags).toEqual(['work', 'fresh'])
    expect(JSON.stringify(colors)).toMatch(/^\{"fresh":"#[\da-f]{6}"\}$/u)
  })

  it('saves from the form as well', () => {
    const dialog = mountDialog()
    dialog.find('form').dispatchEvent(new Event('submit', { cancelable: true }))
    expect(dialog.emissions('save')).toEqual([[['work'], {}]])
  })

  it('cancels from Cancel and from the close button, never from Escape', () => {
    const dialog = mountDialog()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(dialog.emissions('cancel')).toEqual([])
    button(dialog, 'Cancel').click()
    dialog.find('.dialog-close').click()
    expect(dialog.emissions('cancel')).toEqual([[], []])
  })
})
