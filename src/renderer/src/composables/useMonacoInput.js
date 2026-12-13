import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as monaco from 'monaco-editor'
import { useSettingsStore } from '../../../App/Renderer/useSettingsStore'
import { useEditorText } from './useEditorText'
import { MONACO_THEME, applyMonacoTheme } from './useMonacoTheme'
import { indentStyleFor } from '../../../Shared/Kernel/indentStyleFor'

// A Monaco editor bound to a `content` ref: two-way sync, live language switching,
// theme mirrored in.
/**
 * @param {object} args
 * @param {import('vue').Ref<HTMLElement|null>} args.container  element to mount into
 * @param {import('vue').Ref<string>} args.content              two-way bound text
 * @param {import('vue').Ref<string>} args.language             Monaco language id
 * @param {object} [args.options]                               extra editor options
 * @returns {{ ready: import('vue').Ref<boolean>, editorInstance: () => object|null, reset: (value?: string) => void, applySelectionEdit: (transform: (m: {text: string, start: number, end: number}) => ({text: string, start: number, end: number}|null)) => void, layout: () => void, openFind: (withReplace: boolean) => void, cursor: import('vue').Ref<{line: number, column: number}|null> }}
 */
const FONT_PX = 12.5
const BASE_OPTIONS = {
  // Monaco 0.55+ types through EditContext; paste, focus and the input tests need the textarea.
  editContext: false,
  theme: MONACO_THEME,
  automaticLayout: true,
  minimap: { enabled: false },
  // No right-hand overview-ruler lane: with the minimap off it only paints a
  // stock-theme border that reads as a white sliver against the app surface.
  overviewRulerLanes: 0,
  overviewRulerBorder: false,
  hideCursorInOverviewRuler: true,
  scrollbar: { useShadows: false },
  scrollBeyondLastLine: false,
  contextmenu: false,
  cursorWidth: 1
}

// The language's indent unless the code already has one, which detectIndentation keeps.
function detectIndent(editor, language) {
  const { insertSpaces, tabSize } = indentStyleFor(language)
  editor.getModel().detectIndentation(insertSpaces, tabSize)
}

function setLanguage(editor, language) {
  monaco.editor.setModelLanguage(editor.getModel(), language)
  detectIndent(editor, language)
}

function attachEditor(editor, { text, content, language, cursor }) {
  text.attach(editor)
  setLanguage(editor, language.value)
  editor.onDidChangeCursorPosition(({ position }) => {
    cursor.value = { line: position.lineNumber, column: position.column }
  })
  editor.onDidChangeModelContent(({ isFlush }) => {
    content.value = editor.getValue()
    if (isFlush) detectIndent(editor, language.value)
  })
  // Text can land after the language was picked: the menu's paste is async, a snippet loads late.
  editor.onDidPaste(() => detectIndent(editor, language.value))
}

/** Open Monaco's find widget, with the replace row when asked. */
function runFind(editor, withReplace) {
  if (!editor) return
  editor.focus()
  editor.getAction(withReplace ? 'editor.action.startFindReplaceAction' : 'actions.find')?.run()
}

/**
 * Bridge Monaco's line/column selection to flat offsets, run a pure transform
 * as one undo step, then restore the selection.
 */
function applyTransform(editor, transform) {
  if (!editor) return
  const model = editor.getModel()
  const sel = editor.getSelection()
  const start = model.getOffsetAt(sel.getStartPosition())
  const end = model.getOffsetAt(sel.getEndPosition())
  const result = transform({ text: model.getValue(), start, end })
  if (!result) return
  editor.pushUndoStop()
  editor.executeEdits('toolbar', [{ range: model.getFullModelRange(), text: result.text }])
  editor.pushUndoStop()
  editor.setSelection(
    monaco.Selection.fromPositions(
      model.getPositionAt(result.start),
      model.getPositionAt(result.end)
    )
  )
  editor.focus()
}

// setValue wipes the undo stack; a replacement over existing text stays undoable.
function replaceKeepingUndo(editor, value) {
  const model = editor.getModel()
  if (!model?.getValue()) return editor.setValue(value)
  editor.pushUndoStop()
  const applied = editor.executeEdits('replace', [
    { range: model.getFullModelRange(), text: value }
  ])
  if (applied) editor.pushUndoStop()
  else editor.setValue(value)
}

export function useMonacoInput({ container, content, language, readOnly, options = {} }) {
  const settings = useSettingsStore()
  const text = useEditorText({ basePx: FONT_PX })
  const ready = ref(false)
  const cursor = ref(null)
  let editor = null

  // `readOnly` may be a ref (view/edit mode) or absent; read it either way.
  const isReadOnly = () => (readOnly ? !!readOnly.value : false)

  // Re-created when a container appears: a masked secret unmounts it, never hides it.
  function createEditor() {
    if (editor || !container.value) return
    // Defined before the editor exists: the option below only NAMES it.
    applyMonacoTheme(settings.theme)
    editor = monaco.editor.create(container.value, {
      ...BASE_OPTIONS,
      value: content.value,
      language: language.value,
      readOnly: isReadOnly(),
      ...options
    })
    attachEditor(editor, { text, content, language, cursor })
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyF, () => openFind(!isReadOnly()))
    ready.value = true
  }

  function destroyEditor() {
    editor?.dispose()
    editor = null
    ready.value = false
  }

  onMounted(createEditor)
  watch(container, (el) => (el ? createEditor() : destroyEditor()))

  watch(content, (value) => {
    if (editor && editor.getValue() !== value) replaceKeepingUndo(editor, value)
  })
  watch(language, (lang) => {
    if (editor) setLanguage(editor, lang)
  })
  if (readOnly) watch(readOnly, (ro) => editor?.updateOptions({ readOnly: !!ro }))
  // post-flush: applyMonacoTheme probes the live palette, after data-theme is stamped.
  watch(() => settings.theme, applyMonacoTheme, { flush: 'post' })
  onBeforeUnmount(destroyEditor)

  // Replace the content and put the caret back where the user is working.
  function reset(value = '') {
    content.value = value
    editor?.setValue(value)
    editor?.focus()
  }

  const applySelectionEdit = (transform) => applyTransform(editor, transform)

  const openFind = (withReplace) => runFind(editor, withReplace && !isReadOnly())

  // Re-layout after the editor was created in a hidden container and then shown.
  const layout = () => editor?.layout()
  const editorInstance = () => editor

  return { ready, cursor, reset, applySelectionEdit, layout, openFind, editorInstance }
}
