import * as monaco from 'monaco-editor'
import {
  type DiffEditor,
  type DiffWorkbench,
  diffEditorOptions
} from '../../../Modules/Comparison/renderer'
import { useEditorText } from '../Editor/useEditorText'
import { followEditorTheme } from '../Editor/followEditorTheme'
import { MONACO_THEME } from '../Editor/monacoTheme'
import { useTabScroll } from '../../../Modules/Tabs/renderer'
import { useTabsStore } from '../Tabs/useTabsStore'
import { cameraScroller, diffPaneScroller } from '../../../Modules/ImageExport/renderer'
import { editorPane } from '../ImageExport/editorPane'

type Editor = monaco.editor.IStandaloneDiffEditor
type Model = monaco.editor.ITextModel
type EditorSide = Parameters<DiffEditor['show']>[0]
type EditorView = Parameters<DiffEditor['setView']>[0]

interface Following {
  // Keeps the editor on the app's zoom and typeface.
  readonly text: Pick<ReturnType<typeof useEditorText>, 'attach'>
  // Puts a tab back where it was scrolled to, once the diff has laid out.
  readonly restoreScroll: (pane: { setScrollTop: (top: number) => void }) => void
}

let modelCount = 0

// Named, so Monaco files its options under the name it later looks them up
// by: unnamed, the first editor option changed (a zoom step) re-guessed the
// indentation and re-parsed the brackets of every line, on every model.
function modelOf(side: EditorSide): Model {
  modelCount += 1
  const name = monaco.Uri.from({
    scheme: 'inmemory',
    authority: 'diff',
    path: `/${String(modelCount)}`
  })
  return monaco.editor.createModel(side.text, side.language, name)
}

const viewOptions = (view: EditorView): monaco.editor.IDiffEditorOptions => ({
  renderSideBySide: view.isSideBySide,
  ignoreTrimWhitespace: view.shouldIgnoreTrimWhitespace
})

type PaneScroller = ReturnType<typeof diffPaneScroller>

const isSameSide = (shown: EditorSide | undefined, side: EditorSide): boolean =>
  shown?.text === side.text && shown.language === side.language

// What the editor last compared, handed on again when it is asked to
// show the same texts: they are kept rather than compared over.
function diffHearing(
  ...[editor, following]: [Editor, Following]
): DiffEditor['onDiff'] & { replay: () => void } {
  let heard: (() => void) | null = null
  const hear = (listener: Parameters<DiffEditor['onDiff']>[0]): void => {
    const handOn = (): void => {
      const changes = editor.getLineChanges()
      listener(changes)
      if (changes) following.restoreScroll(editor.getModifiedEditor())
    }
    heard = handOn
    editor.onDidUpdateDiff(handOn)
  }
  return Object.assign(hear, {
    replay: (): void => {
      heard?.()
    }
  })
}

interface ShownTexts {
  isShowing: (left: EditorSide, right: EditorSide) => boolean
  show: (left: EditorSide, right: EditorSide) => void
  dispose: () => void
}

// The two models on show, and the texts they were made from.
function shownTexts(editor: Editor): ShownTexts {
  let models: Model[] = []
  let sides: EditorSide[] = []
  return {
    isShowing: (left, right) => isSameSide(sides[0], left) && isSameSide(sides[1], right),
    show(left, right): void {
      const stale = models
      const [original, modified] = [modelOf(left), modelOf(right)]
      models = [original, modified]
      sides = [left, right]
      editor.setModel({ original, modified })
      // Only once the editor has let go of them: disposing one in use throws.
      for (const model of stale) model.dispose()
    },
    dispose(): void {
      for (const model of models) model.dispose()
    }
  }
}

function changeCursor(editor: Editor): Pick<DiffEditor, 'onCursor' | 'goToLine'> {
  const modified = editor.getModifiedEditor()
  return {
    onCursor: (listener): void => {
      modified.onDidChangeCursorPosition((moved) => {
        listener(moved.position.lineNumber)
      })
      modified.onDidChangeModel(() => {
        listener(1)
      })
    },
    // The original pane follows: the editor keeps the two scrolled together.
    goToLine: (line): void => {
      modified.setPosition({ lineNumber: line, column: 1 })
      modified.revealLineInCenter(line)
    }
  }
}

// The real editor, by what a comparison does with it.
function diffEditor(
  ...[editor, following, scroller]: [Editor, Following, PaneScroller]
): DiffEditor {
  const texts = shownTexts(editor)
  const onDiff = diffHearing(editor, following)
  return {
    show(left, right): void {
      if (texts.isShowing(left, right)) onDiff.replay()
      else texts.show(left, right)
    },
    setView: (view): void => {
      editor.updateOptions(viewOptions(view))
    },
    // Hidden, the picture and the tab's scroll must not read it.
    setShown: (isShown): void => {
      cameraScroller.register(isShown ? scroller : null)
      if (isShown) editor.layout()
    },
    onDiff,
    ...changeCursor(editor),
    dispose(): void {
      cameraScroller.register(null)
      // The editor first, which lets go of its models.
      editor.dispose()
      texts.dispose()
    }
  }
}

// Makes the diff editor for a viewer. It is called in the viewer's setup:
// the editor follows the zoom, the typeface and the tab.
export function diffWorkbench(): DiffWorkbench {
  const following: Following = {
    text: useEditorText(),
    restoreScroll: useTabScroll(useTabsStore())
  }
  return {
    open(host, view): DiffEditor {
      // Defined before the editor exists: an unknown theme name leaves the
      // editor on its stock palette without a word.
      followEditorTheme()
      const options = diffEditorOptions({ theme: MONACO_THEME, ...view })
      const editor = monaco.editor.createDiffEditor(host, options)
      following.text.attach(editor, editor.getModifiedEditor())
      const panes = {
        modified: editorPane(editor.getModifiedEditor()),
        original: editorPane(editor.getOriginalEditor())
      }
      const scroller = diffPaneScroller(panes)
      cameraScroller.register(scroller)
      return diffEditor(editor, following, scroller)
    }
  }
}
