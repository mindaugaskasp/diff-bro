import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { monaco, resetMonaco } from '../../../Characterisation/Editor/fakeMonaco'
import {
  actionNamed,
  buttonReading,
  openDocument,
  pressEscape,
  savedSnippet,
  typeTag
} from './snippetDocumentDesk'
import { resetGutter } from './snippetDocumentMonaco'

vi.mock('monaco-editor', async (importOriginal) => {
  const fake = await import('./snippetDocumentMonaco')
  return fake.documentMonaco(await importOriginal())
})

afterEach(() => {
  resetMonaco()
  resetGutter()
})

describe('SnippetDocument: a new snippet', () => {
  it('opens for editing, named as new, with nothing yet said wrong', async () => {
    const { mounted } = await openDocument({ editing: { id: null } })
    expect(mounted.find('section.snippet-doc').ariaLabel).toBe('New snippet')
    expect(mounted.findAll('.editor-area.editing')).toHaveLength(1)
    expect(mounted.findAll('.required-hint')).toEqual([])
    expect(monaco.editors).toHaveLength(1)
  })

  it('asks for content once a save of the empty body was tried', async () => {
    const { mounted } = await openDocument({ editing: { id: null } })
    useUiStore().requestSnippetSave()
    await mounted.settle()
    expect(mounted.find('.required-hint').textContent.trim()).toBe(
      'A snippet needs content to save.'
    )
  })

  it('asks for content once what was typed is removed', async () => {
    const { mounted } = await openDocument({ editing: { id: null } })
    monaco.editors[0]?.typeText('draft')
    await mounted.settle()
    expect(mounted.findAll('.required-hint')).toEqual([])
    monaco.editors[0]?.setValue('')
    await mounted.settle()
    expect(mounted.findAll('.required-hint')).toHaveLength(1)
  })

  it('takes no save tried on another tab as its own', async () => {
    const { mounted } = await openDocument({ editing: { id: null }, isBehind: true })
    useUiStore().requestSnippetSave()
    await mounted.settle()
    expect(mounted.findAll('.required-hint')).toEqual([])
  })

  it('asks for a name once it has content', async () => {
    const { mounted } = await openDocument({ editing: { id: null, initialContent: 'body' } })
    expect(mounted.find('.doc-name .ghost-field').classList.contains('invalid')).toBe(true)
    expect(mounted.findAll('.required-hint')).toEqual([])
  })

  it('takes a typed name onto its tab', async () => {
    const { mounted, tab } = await openDocument({ editing: { id: null, initialContent: 'body' } })
    const input = mounted.find('.doc-name input', HTMLInputElement)
    input.value = 'Typed'
    input.dispatchEvent(new Event('input'))
    await mounted.settle()
    expect(tab.title).toBe('Typed')
    expect(mounted.find('.doc-name .ghost-field').classList.contains('invalid')).toBe(false)
  })

  it('takes a file dragged over its text for itself', async () => {
    const { mounted } = await openDocument({ editing: { id: null } })
    const dragged = new Event('dragover', { bubbles: true, cancelable: true })
    mounted.find('.editor-area').dispatchEvent(dragged)
    expect(dragged.defaultPrevented).toBe(true)
  })

  it('puts its actions in the toolbar while its tab is in front', async () => {
    const { mounted } = await openDocument({ editing: { id: null } })
    expect(mounted.findAll('#toolbar-doc-actions button[aria-label="Save"]')).toHaveLength(1)
  })

  it('leaves the toolbar alone while its tab is behind', async () => {
    const { mounted } = await openDocument({ editing: { id: null }, isBehind: true })
    expect(mounted.findAll('#toolbar-doc-actions button')).toEqual([])
  })

  it('saves, and then reads as a saved snippet in its rendered view', async () => {
    const { mounted, tab } = await openDocument({
      editing: {
        id: null,
        initialName: 'Readme',
        initialContent: '# Hi',
        initialLanguage: 'markdown'
      }
    })
    buttonReading(mounted, '.es-view button', 'Plain').click()
    actionNamed(mounted, 'Save').click()
    await mounted.settle()
    expect(useSnippetStore().entries.map((entry) => entry.name)).toEqual(['Readme'])
    expect(tab.snippet?.id).toBe(useSnippetStore().entries[0]?.id)
    expect(mounted.find('.es-view button.on').textContent.trim()).toBe('Rendered')
    expect(mounted.findAll('.edit-cue')).toHaveLength(1)
  })

  it('holds the save while a tag is nested too deep', async () => {
    const { mounted } = await openDocument({
      editing: { id: null, initialName: 'Deep', initialContent: 'body' }
    })
    typeTag(mounted, 'a/b/c/d/e/f/g/h/i/j')
    actionNamed(mounted, 'Save').click()
    await mounted.settle()
    expect(useSnippetStore().entries).toEqual([])
  })

  it('names the folder a file was opened from', async () => {
    const { mounted } = await openDocument({
      editing: { id: null, initialContent: 'x', openedPath: '/work/a.txt', openedFrom: '/work' }
    })
    expect(mounted.find('.es-opened').dataset['tip']).toBe('/work')
  })

  it('names no folder for a draft that came from no file', async () => {
    const { mounted } = await openDocument({ editing: { id: null } })
    expect(mounted.findAll('.es-opened')).toEqual([])
  })
})

describe('SnippetDocument: a saved snippet', () => {
  it('opens read-only on its text, and is edited from a press on it', async () => {
    const { mounted } = await openDocument({ editing: { id: 'sn-1' }, entries: [savedSnippet()] })
    expect(mounted.find('section.snippet-doc').ariaLabel).toBe('Snippet')
    expect(mounted.find('.edit-cue').textContent.trim()).toBe('Click to edit')
    expect(monaco.editors[0]?.getValue()).toBe('saved text')
    mounted.find('.editor-area').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await mounted.settle()
    expect(mounted.find('section.snippet-doc').ariaLabel).toBe('Edit snippet')
    expect(mounted.findAll('.edit-cue')).toEqual([])
  })

  it('leaves editing on Escape while nothing changed', async () => {
    const { mounted } = await openDocument({ editing: { id: 'sn-1' }, entries: [savedSnippet()] })
    mounted.find('.editor-area').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await mounted.settle()
    pressEscape(mounted.find('.editor-area'))
    await mounted.settle()
    expect(mounted.find('section.snippet-doc').ariaLabel).toBe('Snippet')
  })

  it('goes into editing to take a picked language', async () => {
    const { mounted } = await openDocument({ editing: { id: 'sn-1' }, entries: [savedSnippet()] })
    const select = mounted.find('select.lang-select', HTMLSelectElement)
    select.value = 'json'
    select.dispatchEvent(new Event('change'))
    await mounted.settle()
    expect(mounted.find('section.snippet-doc').ariaLabel).toBe('Edit snippet')
    expect(select.value).toBe('json')
  })

  it('goes into editing from a press on its name', async () => {
    const { mounted } = await openDocument({ editing: { id: 'sn-1' }, entries: [savedSnippet()] })
    mounted.find('label.doc-name').dispatchEvent(new MouseEvent('mousedown'))
    await mounted.settle()
    expect(mounted.find('section.snippet-doc').ariaLabel).toBe('Edit snippet')
  })

  it('goes into editing from a press on its tags', async () => {
    const { mounted } = await openDocument({ editing: { id: 'sn-1' }, entries: [savedSnippet()] })
    mounted.find('button.add-pill').click()
    await mounted.settle()
    expect(mounted.findAll('input.taginput')).toHaveLength(1)
  })

  it('keeps a changed tag set as the draft’s', async () => {
    const { mounted, tab } = await openDocument({
      editing: { id: 'sn-1' },
      entries: [savedSnippet()]
    })
    mounted.find('button.add-pill').click()
    await mounted.settle()
    typeTag(mounted, 'ops')
    await mounted.settle()
    expect(tab.dirty).toBe(true)
  })
})
