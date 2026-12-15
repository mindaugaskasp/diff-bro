import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import RenderedEditor from '../../../../../src/Modules/TextTools/Renderer/RenderedEditor/RenderedEditor.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { type Panel, mountPart } from '../ToolPanel/toolPanel'

interface Exposed {
  readonly focus: () => void
  readonly applyFormat: (id: string) => void
}

const isExposed = (candidate: unknown): candidate is Exposed =>
  typeof candidate === 'object' &&
  candidate !== null &&
  typeof Reflect.get(candidate, 'focus') === 'function' &&
  typeof Reflect.get(candidate, 'applyFormat') === 'function'

const exposed = ref<unknown>(null)
const published: unknown[] = []
const publish = (text: unknown): void => {
  published.push(text)
}

const editorHost = {
  setup: (): (() => ReturnType<typeof h>) => () =>
    h(RenderedEditor, {
      content: '**bold** text',
      'onUpdate:content': publish,
      ref: (instance: unknown) => {
        exposed.value = instance
      }
    })
}

function exposedEditor(): Exposed {
  if (!isExposed(exposed.value)) throw new Error('the editor exposed nothing')
  return exposed.value
}

const editable = (editor: Panel): HTMLElement => editor.find('.rendered-editor')

function putCaretIn(element: Element): void {
  const strong = element.querySelector('strong')
  const text = [...(strong?.childNodes ?? [])].find((node) => node.textContent === 'bold')
  if (!text) throw new Error('no text to put a caret in')
  document.getSelection()?.collapse(text, 1)
}

describe('RenderedEditor', () => {
  it('draws Markdown as an editable text box', () => {
    const editor = mountPart(RenderedEditor, { content: '# Title' })
    const box = editable(editor)
    expect(box.getAttribute('contenteditable')).toBe('true')
    expect(box.getAttribute('role')).toBe('textbox')
    expect(box.getAttribute('aria-label')).toBe('Rendered content, editable')
    expect(box.querySelector('h1')?.textContent.trim()).toBe('Title')
  })

  it('draws Jira when that is the dialect, and nothing for no content', () => {
    const jira = mountPart(RenderedEditor, { content: 'h2. Title', dialect: 'jira' })
    expect(jira.root.querySelector('h2')?.textContent.trim()).toBe('Title')
    const empty = mountPart(RenderedEditor, {})
    expect(empty.root.querySelector('.rendered-editor')?.children).toHaveLength(0)
  })

  it('writes what was typed back as markup', async () => {
    const editor = mountPart(RenderedEditor, { content: '# Title' })
    const heading = editable(editor).querySelector('h1')
    if (!heading) throw new Error('no heading')
    heading.textContent = 'Changed'
    editable(editor).dispatchEvent(new Event('input'))
    await nextTick()
    expect(editor.emissions('update:content')).toEqual([['# Changed']])
  })

  it('writes a ticked task box back', async () => {
    const editor = mountPart(RenderedEditor, { content: '- [ ] todo' })
    const box = editor.find('.rendered-editor input', HTMLInputElement)
    box.click()
    await nextTick()
    expect(editor.emissions('update:content').at(-1)).toEqual(['- [x] todo'])
  })

  it('takes only plain text from a paste, and nothing from an empty one', async () => {
    const editor = mountPart(RenderedEditor, { content: 'start' })
    const pasted = new Event('paste', { cancelable: true })
    editable(editor).dispatchEvent(pasted)
    await nextTick()
    expect(pasted.defaultPrevented).toBe(true)
    expect(editor.emissions('update:content')).toEqual([])
  })

  it('focuses its text box, and formats the selection when asked', async () => {
    const editor = mountComponent(editorHost, {})
    const box = editor.find('.rendered-editor')
    exposedEditor().focus()
    expect(document.activeElement).toBe(box)
    putCaretIn(box)
    exposedEditor().applyFormat('h1')
    await nextTick()
    expect(published).toEqual(['# **bold** text'])
  })

  it('focuses nothing once it has closed', () => {
    const editor = mountComponent(editorHost, {})
    const focus = exposedEditor().focus
    editor.unmount()
    focus()
    expect(document.activeElement).toBe(document.body)
  })
})
