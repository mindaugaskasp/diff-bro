import { type Ref, onBeforeUnmount, onMounted, watch } from 'vue'
import { applyMonacoTheme } from './applyMonacoTheme'
import { applyTransform } from './applyTransform'
import { type Cursor, type InputWiring, MonacoInput } from './MonacoInput'
import { replaceKeepingUndo } from './replaceKeepingUndo'
import { setEditorLanguage } from './setEditorLanguage'
import { useSettingsStore } from '../Settings/useSettingsStore'

function followInput(input: MonacoInput, wiring: InputWiring): void {
  watch(wiring.container, (element) => {
    if (element) input.create()
    else input.destroy()
  })
  watch(wiring.content, (text) => {
    const editor = input.current()
    if (editor && editor.getValue() !== text) replaceKeepingUndo(editor, text)
  })
  watch(wiring.language, (language) => {
    const editor = input.current()
    if (editor) setEditorLanguage(editor, language)
  })
  if (wiring.readOnly) {
    watch(wiring.readOnly, (isReadOnly) => {
      input.current()?.updateOptions({ readOnly: isReadOnly })
    })
  }
  // After the flush: the theme probes the live palette once data-theme is
  // stamped.
  watch(() => useSettingsStore().theme, applyMonacoTheme, { flush: 'post' })
}

interface InputControls {
  ready: Ref<boolean>
  cursor: Ref<Cursor | null>
  reset: (text?: string) => void
  applySelectionEdit: (transform: Parameters<typeof applyTransform>[1]) => void
  layout: () => void
  openFind: (shouldReplace: boolean) => void
  editorInstance: () => ReturnType<MonacoInput['current']>
}

function controlsOf(input: MonacoInput, wiring: InputWiring): InputControls {
  return {
    ready: input.ready,
    cursor: input.cursor,
    // The content replaced, and the caret back where the person works.
    reset: (text = ''): void => {
      Object.assign(wiring.content, { value: text })
      input.current()?.setValue(text)
      input.current()?.focus()
    },
    applySelectionEdit: (transform): void => {
      applyTransform(input.current(), transform)
    },
    openFind: (shouldReplace): void => {
      input.openFind(shouldReplace && !input.isReadOnly())
    },
    // Laid out again after it was made in a hidden container and shown.
    layout: (): void => {
      input.current()?.layout()
    },
    editorInstance: () => input.current()
  }
}

// A Monaco editor bound to a content ref both ways, its language switched
// live and the theme mirrored in.
export function useMonacoInput(wiring: InputWiring): InputControls {
  const input = new MonacoInput(wiring)
  onMounted(() => {
    input.create()
  })
  followInput(input, wiring)
  onBeforeUnmount(() => {
    input.destroy()
  })
  return controlsOf(input, wiring)
}
