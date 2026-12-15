import { type ComputedRef, type Ref, computed, nextTick, ref, shallowRef, watch } from 'vue'
import type { Block } from '../../Domain/Markup/Block'
import type { BlockDrafts } from '../../Domain/Markup/BlockDraft'
import { parseJira } from '../../Domain/Markup/parseJira'
import { parseMarkdown } from '../../Domain/Markup/parseMarkdown'
import { serializeJira } from '../../Domain/Markup/serializeJira'
import { serializeMarkdown } from '../../Domain/Markup/serializeMarkdown'
import { caretOffset } from './caretOffset'
import { domToBlocks } from './domToBlocks'
import { formatDom } from './formatDom'
import { isInListItem } from './isInListItem'
import { rangeIn } from './rangeIn'
import { restoreCaret } from './restoreCaret'

interface Dialect {
  readonly parse: (source: string) => Block[]
  readonly serialize: (blocks: BlockDrafts) => string
}

export interface Editor {
  // The contenteditable element.
  readonly root: Readonly<Ref<HTMLElement | null>>
  // The markup, bound both ways.
  readonly content: Ref<string>
  readonly dialect: Readonly<Ref<string>>
}

export interface ContentEditable {
  readonly blocks: ComputedRef<Block[]>
  // Keys the subtree, so it is rebuilt when the content changes from outside.
  readonly version: ComputedRef<number>
  readonly onInput: () => void
  readonly onToggleTask: () => void
  readonly onPaste: (pasted: ClipboardEvent) => void
  readonly onKeydown: (pressed: KeyboardEvent) => void
  readonly applyFormat: (id: string) => void
}

const MARKDOWN: Dialect = { parse: parseMarkdown, serialize: serializeMarkdown }
const DIALECTS: ReadonlyMap<string, Dialect> = new Map<string, Dialect>([
  ['markdown', MARKDOWN],
  ['jira', { parse: parseJira, serialize: serializeJira }]
])

const dialectOf = (name: string): Dialect => DIALECTS.get(name) ?? MARKDOWN

function insertText(root: HTMLElement, text: string): void {
  const range = rangeIn(root)
  if (!range) return
  range.deleteContents()
  const node = root.ownerDocument.createTextNode(text)
  range.insertNode(node)
  range.setStartAfter(node)
  range.collapse(true)
}

type Handlers = Pick<ContentEditable, 'onPaste' | 'onKeydown' | 'applyFormat'>

// These need only the element and a way to publish what it now holds.
function editHandlers(root: Editor['root'], publish: () => void): Handlers {
  const format = (id: string): void => {
    if (formatDom(root.value, id) === 'formatted') publish()
  }
  return {
    // A native paste inserts the clipboard's text/html: markup its author chose,
    // landing in the DOM behind Vue's back. Only text/plain is ever read (hard rule 8).
    onPaste: (pasted): void => {
      pasted.preventDefault()
      const text = pasted.clipboardData?.getData('text/plain') ?? ''
      if (text === '' || !root.value) return
      insertText(root.value, text)
      publish()
    },
    // Tab is how a dialog field is left, so it is taken only inside a list.
    onKeydown: (pressed): void => {
      if (pressed.key !== 'Tab' || !isInListItem(root.value)) return
      pressed.preventDefault()
      format(pressed.shiftKey ? 'outdent' : 'indent')
    },
    applyFormat: format
  }
}

function renderKeepingCaret(root: Editor['root'], render: () => void): void {
  const caret = caretOffset(root.value)
  render()
  void nextTick(() => {
    restoreCaret(root.value, caret)
  })
}

// The WYSIWYG loop of the rendered views. While typing, the DOM is the source
// of truth: rendering again from the text it produced would replace every node
// under the caret. So the tree is refreshed only when the content changes from outside.
export function useContentEditable(editor: Editor): ContentEditable {
  const { root, content, dialect } = editor
  const blocks = shallowRef(dialectOf(dialect.value).parse(content.value))
  const published = ref(content.value)
  const version = ref(0)
  const render = (): void => {
    blocks.value = dialectOf(dialect.value).parse(content.value)
    version.value += 1
  }
  const publish = (): void => {
    published.value = dialectOf(dialect.value).serialize(domToBlocks(root.value))
    content.value = published.value
  }
  watch(content, (next) => {
    if (next !== published.value) renderKeepingCaret(root, render)
  })
  watch(dialect, render)
  return {
    blocks: computed(() => blocks.value),
    version: computed(() => version.value),
    onInput: publish,
    // A checkbox toggle changes a property, which fires change and never input.
    onToggleTask: publish,
    ...editHandlers(root, publish)
  }
}
