import { beforeEach, describe, expect, it } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import { rootOf, selectIn, textIn } from './dom'
import {
  type ContentEditable,
  type Selection,
  type SelectionEdit,
  caretOffset,
  useContentEditable,
  useFormatToolbar
} from './rendererSubject'

interface Editor {
  readonly root: HTMLElement
  readonly content: Ref<string>
  readonly dialect: Ref<string>
  readonly editable: ContentEditable
}

function editorOver(html: string, dialectName = 'markdown', markup = ''): Editor {
  const root = rootOf(html)
  const content = ref(markup)
  const dialect = ref(dialectName)
  return {
    root,
    content,
    dialect,
    editable: useContentEditable({ root: ref(root), content, dialect })
  }
}

interface Fake {
  readonly calls: string[]
  readonly event: Record<string, unknown>
}

function pasteOf(clipboard: Readonly<Record<string, string>>): Fake {
  const calls: string[] = []
  const event = {
    preventDefault: (): void => {
      calls.push('prevented')
    },
    clipboardData: {
      ['getData']: (type: string): string => {
        calls.push(type)
        return clipboard[type] ?? ''
      }
    }
  }
  return { calls, event }
}

function keyOf(key: string, isShifted = false): Fake {
  const calls: string[] = []
  const event = {
    key,
    shiftKey: isShifted,
    preventDefault: (): void => {
      calls.push('prevented')
    }
  }
  return { calls, event }
}

const TWO_ITEMS = '<ul class="ji-list"><li data-depth="1">one</li><li data-depth="1">two</li></ul>'

beforeEach(() => {
  document.body.replaceChildren()
  window.getSelection()?.removeAllRanges()
})

describe('editing a rendered view', () => {
  it('parses the content it starts with, in its dialect', () => {
    expect(editorOver('', 'markdown', '# T').editable.blocks.value).toEqual([
      { type: 'heading', level: 1, inlines: [{ type: 'text', text: 'T' }] }
    ])
    expect(editorOver('', 'jira', 'h2. T').editable.blocks.value).toEqual([
      { type: 'heading', level: 2, inlines: [{ type: 'text', text: 'T' }] }
    ])
    expect(editorOver('', 'klingon', '# T').editable.blocks.value).toEqual([
      { type: 'heading', level: 1, inlines: [{ type: 'text', text: 'T' }] }
    ])
    expect(editorOver('', 'toString', '# T').editable.version.value).toBe(0)
  })

  it('writes the view back as markup on input, in its dialect', () => {
    const markdown = editorOver('<h2 class="ji-h">Title</h2>')
    markdown.editable.onInput()
    expect(markdown.content.value).toBe('## Title')
    const jira = editorOver('<h2 class="ji-h">Title</h2>', 'jira')
    jira.editable.onInput()
    expect(jira.content.value).toBe('h2. Title')
  })

  it('writes a ticked task back', () => {
    const editor = editorOver(
      '<ul class="ji-list ji-tasks"><li class="ji-task" data-depth="1"><input type="checkbox">todo</li></ul>'
    )
    const box = editor.root.querySelector('input')
    if (box) box.checked = true
    editor.editable.onToggleTask()
    expect(editor.content.value).toBe('- [x] todo')
  })

  it('does not render again from what it wrote itself', async () => {
    const editor = editorOver('<h2 class="ji-h">Title</h2>', 'markdown', '## Title')
    const before = editor.editable.blocks.value
    editor.root.querySelector('h2')?.append('!')
    editor.editable.onInput()
    await nextTick()
    expect(editor.content.value).toBe('## Title!')
    expect(editor.editable.blocks.value).toBe(before)
    expect(editor.editable.version.value).toBe(0)
  })

  it('renders again when the content changes from outside, keeping the caret', async () => {
    const editor = editorOver('<p class="ji-p">old text</p>', 'markdown', 'old text')
    selectIn(textIn(editor.root, 'p'), 3)
    editor.content.value = '# new'
    await nextTick()
    expect(editor.editable.blocks.value).toEqual([
      { type: 'heading', level: 1, inlines: [{ type: 'text', text: 'new' }] }
    ])
    expect(editor.editable.version.value).toBe(1)
    await nextTick()
    expect(caretOffset(editor.root)).toBe(3)
  })

  it('renders again when the dialect changes', async () => {
    const editor = editorOver('', 'markdown', 'h1. T')
    expect(editor.editable.blocks.value).toEqual([
      { type: 'paragraph', lines: [[{ type: 'text', text: 'h1. T' }]] }
    ])
    editor.dialect.value = 'jira'
    await nextTick()
    expect(editor.editable.blocks.value).toEqual([
      { type: 'heading', level: 1, inlines: [{ type: 'text', text: 'T' }] }
    ])
    expect(editor.editable.version.value).toBe(1)
  })
})

describe('pasting into a rendered view', () => {
  it('reads plain text only, and stops the browser pasting markup', () => {
    const editor = editorOver('<p class="ji-p">x</p>')
    const pasted = pasteOf({ 'text/plain': 'safe', 'text/html': '<img src=x onerror="alert(1)">' })
    editor.editable.onPaste(pasted.event)
    expect(pasted.calls).toEqual(['prevented', 'text/plain'])
  })

  it('puts the text at the caret, over any selection, and the caret after it', () => {
    const editor = editorOver('<p class="ji-p">a-c</p>', 'markdown', 'a-c')
    selectIn(textIn(editor.root, 'p'), 1, 2)
    editor.editable.onPaste(pasteOf({ 'text/plain': '<b>' }).event)
    expect(editor.content.value).toBe('a<b>c')
    expect(editor.root.querySelector('b')).toBeNull()
    expect(caretOffset(editor.root)).toBe(4)
  })

  it('changes nothing for a paste with no plain text, or with no caret in the view', () => {
    const editor = editorOver('<p class="ji-p">x</p>', 'markdown', 'kept')
    selectIn(textIn(editor.root, 'p'), 1)
    const empty = pasteOf({ 'text/html': '<b>no</b>' })
    editor.editable.onPaste(empty.event)
    expect(empty.calls).toContain('prevented')
    expect(editor.content.value).toBe('kept')
    window.getSelection()?.removeAllRanges()
    editor.editable.onPaste(pasteOf({ 'text/plain': 'lost' }).event)
    expect(editor.root.textContent).toBe('x')
    const other = document.createElement('p')
    other.textContent = 'elsewhere'
    document.body.append(other)
    selectIn(other.firstChild ?? other, 1)
    editor.editable.onPaste(pasteOf({ 'text/plain': 'lost' }).event)
    expect(other.textContent).toBe('elsewhere')
  })
})

describe('keys and the toolbar in a rendered view', () => {
  it('takes Tab inside a list to step the item in, and Shift+Tab to step it out', () => {
    const editor = editorOver(TWO_ITEMS)
    selectIn(textIn(editor.root, 'li', 1), 0)
    const tab = keyOf('Tab')
    editor.editable.onKeydown(tab.event)
    expect(tab.calls).toEqual(['prevented'])
    expect(editor.content.value).toBe('- one\n  - two')
    editor.editable.onKeydown(keyOf('Tab', true).event)
    expect(editor.content.value).toBe('- one\n- two')
  })

  it('takes the key but writes nothing when the item cannot step out', () => {
    const editor = editorOver(TWO_ITEMS, 'markdown', 'kept')
    selectIn(textIn(editor.root, 'li', 0), 0)
    const tab = keyOf('Tab', true)
    editor.editable.onKeydown(tab.event)
    expect(tab.calls).toEqual(['prevented'])
    expect(editor.content.value).toBe('kept')
  })

  it('leaves Tab outside a list, and every other key, to the dialog', () => {
    const editor = editorOver(`<p class="ji-p">plain</p>${TWO_ITEMS}`)
    selectIn(textIn(editor.root, 'p'), 2)
    const tab = keyOf('Tab')
    editor.editable.onKeydown(tab.event)
    selectIn(textIn(editor.root, 'li'), 0)
    const letter = keyOf('a')
    editor.editable.onKeydown(letter.event)
    expect([...tab.calls, ...letter.calls]).toEqual([])
  })

  it('applies a toolbar action to the view and writes it back, or writes nothing', () => {
    const editor = editorOver('<p class="ji-p">a mid b</p>', 'markdown', 'kept')
    selectIn(textIn(editor.root, 'p'), 2, 5)
    editor.editable.applyFormat('nope')
    expect(editor.content.value).toBe('kept')
    editor.editable.applyFormat('bold')
    expect(editor.content.value).toBe('a **mid** b')
  })
})

interface Toolbar {
  readonly edited: (Selection | null)[]
  readonly formatted: string[]
  readonly apply: (id: string) => void
  readonly actionIds: () => string[]
}

function toolbarOver(choices: {
  isMarkdown: boolean
  isPlain?: boolean
  hasRendered?: boolean
}): Toolbar {
  const edited: (Selection | null)[] = []
  const formatted: string[] = []
  const applySelectionEdit = (edit: SelectionEdit): void => {
    edited.push(edit({ text: 'word', start: 0, end: 4 }))
  }
  const rendered = ref(
    choices.hasRendered === false
      ? null
      : { applyFormat: (id: string): number => formatted.push(id) }
  )
  const toolbar = useFormatToolbar({
    isMarkdown: ref(choices.isMarkdown),
    applySelectionEdit,
    ...(choices.isPlain === undefined ? {} : { isPlain: ref(choices.isPlain), rendered })
  })
  return {
    edited,
    formatted,
    apply: toolbar.applyAction,
    actionIds: () => toolbar.actions.value.map((action) => action.id)
  }
}

describe('the format toolbar', () => {
  it('offers the actions of the language on screen', () => {
    expect(toolbarOver({ isMarkdown: true }).actionIds()).toContain('task')
    expect(toolbarOver({ isMarkdown: false }).actionIds()).toContain('underline')
    expect(toolbarOver({ isMarkdown: false }).actionIds()).not.toContain('task')
  })

  it('edits the source, in its language, when the plain editor is on screen', () => {
    const markdown = toolbarOver({ isMarkdown: true, isPlain: true })
    markdown.apply('bold')
    expect(markdown.edited).toEqual([{ text: '**word**', start: 2, end: 6 }])
    expect(markdown.formatted).toEqual([])
    const jira = toolbarOver({ isMarkdown: false })
    jira.apply('bold')
    jira.apply('nope')
    expect(jira.edited).toEqual([{ text: '*word*', start: 1, end: 5 }, null])
  })

  it('hands the action to the rendered view when that is on screen', () => {
    const toolbar = toolbarOver({ isMarkdown: true, isPlain: false })
    toolbar.apply('bold')
    expect(toolbar.formatted).toEqual(['bold'])
    expect(toolbar.edited).toEqual([])
    const unmounted = toolbarOver({ isMarkdown: true, isPlain: false, hasRendered: false })
    expect(() => {
      unmounted.apply('bold')
    }).not.toThrow()
    expect(unmounted.edited).toEqual([])
  })
})
