import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import SnippetDeleteDialog from '../../../../../src/Modules/Snippets/Renderer/Entry/SnippetDeleteDialog.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type DialogWorld, openDialogWorld, snippetNamed } from '../snippetDialogStore'

interface Shown {
  readonly world: DialogWorld
  readonly dialog: () => HTMLElement | null
  readonly note: () => string
  readonly button: (name: string) => HTMLButtonElement | undefined
  readonly checkbox: () => HTMLInputElement | null
}

function showDialog(): Shown {
  const world = openDialogWorld()
  world.store.tags = { work: { color: 'blue', rank: 1 }, idle: { color: 'red', rank: 2 } }
  world.store.entries = [
    snippetNamed('deploy', ['work']),
    snippetNamed('notes', ['work', 'idle']),
    snippetNamed('loose')
  ]
  const { root } = mountComponent(SnippetDeleteDialog, { store: world.store }, world)
  const textOf = (selector: string): string =>
    root.querySelector(selector)?.textContent.replaceAll(/\s+/gu, ' ').trim() ?? ''
  return {
    world,
    dialog: () => root.querySelector('[role="dialog"]'),
    note: () => textOf('.dialog-note'),
    button: (name) =>
      [...root.querySelectorAll('button')].find((found) => found.textContent.trim() === name),
    checkbox: () => root.querySelector('input[type="checkbox"]')
  }
}

async function ask(shown: Shown, type: 'snippet' | 'tag', id: string): Promise<void> {
  shown.world.store.requestDelete(type, id, id)
  await nextTick()
}

async function tick(box: HTMLInputElement | null): Promise<void> {
  box?.click()
  await nextTick()
}

describe('SnippetDeleteDialog', () => {
  it('shows nothing until a delete is asked for', () => {
    expect(showDialog().dialog()).toBeNull()
  })

  it('confirms deleting a snippet, which cannot be undone, with no way to close it but its buttons', async () => {
    const shown = showDialog()
    await ask(shown, 'snippet', 'loose')
    expect(shown.dialog()?.getAttribute('aria-label')).toBe('Delete snippet?')
    expect(shown.note()).toBe('Delete the snippet “loose”? This can’t be undone.')
    expect(shown.checkbox()).toBeNull()
    expect(shown.dialog()?.querySelector('.dialog-close')).toBeNull()
    shown.button('Delete')?.click()
    await nextTick()
    expect(shown.world.store.entries.map((entry) => entry.id)).toEqual(['deploy', 'notes'])
    expect(shown.dialog()).toBeNull()
  })

  it('says when nothing uses a tag, and deletes just the tag', async () => {
    const shown = showDialog()
    shown.world.store.tags = { ...shown.world.store.tags, spare: { color: 'teal', rank: 3 } }
    await ask(shown, 'tag', 'spare')
    expect(shown.dialog()?.getAttribute('aria-label')).toBe('Delete tag?')
    expect(shown.note()).toBe('Delete the tag “spare”? Nothing is using it.')
    expect(shown.checkbox()).toBeNull()
    shown.button('Delete')?.click()
    expect(Object.keys(shown.world.store.tags)).toEqual(['work', 'idle'])
  })

  it('says what a tag is on, and by default takes only the label off it', async () => {
    const shown = showDialog()
    shown.world.diffs.set('release', ['work'])
    await ask(shown, 'tag', 'work')
    expect(shown.note()).toBe(
      'Delete the tag “work”? It’s on 2 snippets and 1 saved diff. They keep the rest of their tags.'
    )
    expect(shown.checkbox()?.closest('label')?.textContent.trim()).toBe(
      'Delete the 2 snippets and 1 saved diff too'
    )
    shown.button('Delete')?.click()
    expect(shown.world.store.entries.map((entry) => entry.tags)).toEqual([[], ['idle'], []])
    expect([...shown.world.diffs]).toEqual([['release', []]])
    expect(shown.world.forgottenTags).toEqual(['work'])
  })

  it('warns, and deletes everything the tag is on, once asked to', async () => {
    const shown = showDialog()
    shown.world.diffs.set('release', ['work'])
    shown.world.diffs.set('other', [])
    await ask(shown, 'tag', 'work')
    await tick(shown.checkbox())
    expect(shown.note()).toBe('Delete the tag “work”? It’s on 2 snippets and 1 saved diff.')
    expect(shown.dialog()?.querySelector('.dialog-note.warn')?.textContent.trim()).toBe(
      'That can’t be undone. A record carrying this tag among others still goes.'
    )
    shown.button('Delete tag and 3')?.click()
    expect(shown.world.store.entries.map((entry) => entry.id)).toEqual(['loose'])
    expect([...shown.world.diffs.keys()]).toEqual(['other'])
  })

  it('names only the kinds a tag is on', async () => {
    const shown = showDialog()
    shown.world.diffs.set('release', ['spare'])
    shown.world.diffs.set('hotfix', ['spare'])
    shown.world.store.tags = { ...shown.world.store.tags, spare: { color: 'teal', rank: 3 } }
    await ask(shown, 'tag', 'spare')
    expect(shown.note()).toContain('It’s on 2 saved diffs.')
    await ask(shown, 'tag', 'idle')
    expect(shown.note()).toContain('It’s on 1 snippet.')
  })

  it('starts unticked on each new tag', async () => {
    const shown = showDialog()
    await ask(shown, 'tag', 'work')
    await tick(shown.checkbox())
    await ask(shown, 'tag', 'idle')
    expect(shown.checkbox()?.checked).toBe(false)
    expect(shown.button('Delete')).toBeDefined()
  })

  it('keeps the plain Delete while ticked if the tag stops holding anything', async () => {
    const shown = showDialog()
    await ask(shown, 'tag', 'idle')
    await tick(shown.checkbox())
    shown.world.store.entries = [snippetNamed('loose')]
    await nextTick()
    expect(shown.checkbox()).toBeNull()
    expect(shown.dialog()?.querySelector('.warn')).toBeNull()
    expect(shown.button('Delete')).toBeDefined()
  })

  it('cancels from Cancel and from Escape, deleting nothing', async () => {
    const shown = showDialog()
    await ask(shown, 'snippet', 'loose')
    shown.button('Cancel')?.click()
    await nextTick()
    expect(shown.dialog()).toBeNull()
    await ask(shown, 'tag', 'work')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(shown.dialog()).toBeNull()
    expect(shown.world.store.entries).toHaveLength(3)
    expect(Object.keys(shown.world.store.tags)).toEqual(['work', 'idle'])
  })
})
