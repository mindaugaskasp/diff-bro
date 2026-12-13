import * as monaco from 'monaco-editor'
import { watch } from 'vue'
import {
  type DiffEditor,
  type DiffWorkbench,
  diffEditorOptions
} from '../../Modules/Comparison/renderer'
import { useEditorText } from '../../renderer/src/composables/useEditorText.js'
import { MONACO_THEME, applyMonacoTheme } from '../../renderer/src/composables/useMonacoTheme.js'
import { useTabScroll } from '../../Modules/Tabs/renderer'
import { useTabsStore } from './useTabsStore'
import { useSettingsStore } from '../../renderer/src/stores/settingsStore.js'
import { cameraScroller, diffPaneScroller } from '../../Modules/ImageExport/renderer'
import { editorPane } from './editorPane'

type Editor = monaco.editor.IStandaloneDiffEditor
type Model = monaco.editor.ITextModel
type EditorSide = Parameters<DiffEditor['show']>[0]
type EditorView = Parameters<DiffEditor['setView']>[0]

interface Following {
  // Keeps the editor on the app's zoom and typeface.
  readonly text: { attach: (editor: object, fontSource?: object) => void }
  // Puts a tab back where it was scrolled to, once the diff has laid out.
  readonly restoreScroll: (pane: { setScrollTop: (top: number) => void }) => void
}

// The settings store, by the one field read: its type is inferred from
// JavaScript.
function themeName(): string {
  const theme: unknown = Reflect.get(useSettingsStore(), 'theme')
  return typeof theme === 'string' ? theme : ''
}

const modelOf = (side: EditorSide): Model => monaco.editor.createModel(side.text, side.language)

const viewOptions = (view: EditorView): monaco.editor.IDiffEditorOptions => ({
  renderSideBySide: view.isSideBySide,
  ignoreTrimWhitespace: view.shouldIgnoreTrimWhitespace
})

// The real editor, by what a comparison does with it.
function diffEditor(editor: Editor, following: Following): DiffEditor {
  let models: Model[] = []
  return {
    show(left, right): void {
      const stale = models
      const [original, modified] = [modelOf(left), modelOf(right)]
      models = [original, modified]
      editor.setModel({ original, modified })
      // Only once the editor has let go of them: disposing one in use throws.
      for (const model of stale) model.dispose()
    },
    setView: (view): void => {
      editor.updateOptions(viewOptions(view))
    },
    onDiff: (listener): void => {
      editor.onDidUpdateDiff(() => {
        const changes = editor.getLineChanges()
        listener(changes)
        if (changes) following.restoreScroll(editor.getModifiedEditor())
      })
    },
    dispose(): void {
      cameraScroller.register(null)
      // The editor first, which lets go of its models.
      editor.dispose()
      for (const model of models) model.dispose()
    }
  }
}

// Makes the diff editor for a viewer. It is called in the viewer's setup:
// the editor follows the zoom, the typeface, the theme and the tab.
export function diffWorkbench(): DiffWorkbench {
  const following: Following = {
    text: useEditorText(),
    restoreScroll: useTabScroll(useTabsStore())
  }
  // After the theme is stamped on the document: the palette is read live.
  watch(themeName, applyMonacoTheme, { flush: 'post' })
  return {
    open(host, view): DiffEditor {
      // Defined before the editor exists: an unknown theme name leaves the
      // editor on its stock palette without a word.
      applyMonacoTheme(themeName())
      const options = diffEditorOptions({ theme: MONACO_THEME, ...view })
      const editor = monaco.editor.createDiffEditor(host, options)
      following.text.attach(editor, editor.getModifiedEditor())
      const panes = {
        modified: editorPane(editor.getModifiedEditor()),
        original: editorPane(editor.getOriginalEditor())
      }
      cameraScroller.register(diffPaneScroller(panes))
      return diffEditor(editor, following)
    }
  }
}
