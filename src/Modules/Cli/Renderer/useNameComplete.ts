import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { completionFor } from '../Domain/Completion/completionFor'

// The input, by what completing touches. A field not yet mounted has none of it.
interface NameField {
  readonly selectionStart?: number | null
  readonly selectionEnd?: number | null
  readonly scrollLeft?: number
  readonly focus?: () => void
  readonly setSelectionRange?: (start: number, end: number) => void
  readonly ownerDocument?: {
    readonly execCommand?: (command: string, hasUi: boolean, text: string) => boolean
  }
}

type KeyPress = Pick<
  KeyboardEvent,
  'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey' | 'isComposing' | 'preventDefault'
>

export interface NameCompleteOptions {
  readonly name: Ref<string>
  readonly names: Ref<readonly string[]>
  readonly isReadOnly?: Ref<boolean> | undefined
}

export interface NameComplete {
  readonly inputEl: Ref<NameField | null>
  readonly overlayEl: Ref<{ scrollLeft: number } | null>
  // Never part of the field's own text: a layer behind the field draws it, so
  // selection, copy and the saved name hold only what was typed or accepted.
  readonly ghost: ComputedRef<string>
  readonly onKeydown: (event: KeyPress) => void
  readonly onScroll: () => void
}

// An input method's own key code: a composition in flight owns the key.
const COMPOSING_KEY = 229

// A modifier means something else was meant (Shift+Tab is how a reader goes
// back), and Tab is a candidate key in CJK input methods.
function isPlainKey(event: KeyPress): boolean {
  if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return false
  return !event.isComposing && Reflect.get(event, 'keyCode') !== COMPOSING_KEY
}

function collapseAtEnd(field: NameField, end: number): void {
  field.focus?.()
  field.setSelectionRange?.(end, end)
}

// Through the browser's editing pipeline, so the accept joins the undo stack
// and raises `input`, which writes the model. The insert lands at the caret and
// replaces the selection, but the ghost is drawn at the end: without the
// collapse Tab splices the completion into the middle of the name.
function isInsertedByEditor(field: NameField | null, suffix: string, end: number): boolean {
  const editor = field?.ownerDocument
  if (!field || !editor?.execCommand) return false
  collapseAtEnd(field, end)
  return editor.execCommand('insertText', false, suffix)
}

function isCaretAt(field: NameField | null, end: number): boolean {
  return field?.selectionStart === end && field.selectionEnd === end
}

// Tab accepts wherever the caret is; the right arrow only from the end, where
// it would otherwise do nothing.
function isAcceptKey(event: KeyPress, field: NameField | null, end: number): boolean {
  if (!isPlainKey(event)) return false
  return event.key === 'Tab' || (event.key === 'ArrowRight' && isCaretAt(field, end))
}

// Inline completion for a snippet name. Escape neither accepts nor dismisses:
// it already closes the panel the field sits in.
export function useNameComplete(options: NameCompleteOptions): NameComplete {
  const typed = options.name
  const inputEl = ref<NameField | null>(null)
  const overlayEl = ref<{ scrollLeft: number } | null>(null)

  // Emptied at the source, not hidden in the template: a read-only input still
  // takes focus and still hears keys.
  const ghost = computed(() =>
    options.isReadOnly?.value === true ? '' : completionFor(typed.value, options.names.value)
  )

  const onKeydown = (event: KeyPress): void => {
    const end = typed.value.length
    if (ghost.value === '' || !isAcceptKey(event, inputEl.value, end)) return
    // Written here only when the browser refused the insert: a second write
    // would clear the undo stack the insert just joined.
    if (!isInsertedByEditor(inputEl.value, ghost.value, end)) typed.value += ghost.value
    event.preventDefault()
  }

  // A single-line input scrolls sideways once its text overflows; the overlay
  // has to follow or the ghost detaches from the caret.
  const onScroll = (): void => {
    const scrolled = inputEl.value?.scrollLeft
    if (overlayEl.value && scrolled !== undefined) overlayEl.value.scrollLeft = scrolled
  }

  return { inputEl, overlayEl, ghost, onKeydown, onScroll }
}
