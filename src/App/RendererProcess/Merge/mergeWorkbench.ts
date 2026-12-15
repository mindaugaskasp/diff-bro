import * as monaco from 'monaco-editor'
import { effectScope } from 'vue'
import type { MergeEditor, Workbench } from '../../../Modules/Merge/renderer'
import { applyMonacoTheme } from '../Editor/applyMonacoTheme'
import { MONACO_THEME } from '../Editor/monacoTheme'
import { useEditorText } from '../Editor/useEditorText'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { MERGE_EDITOR_OPTIONS } from './mergeEditorOptions'

type Editor = monaco.editor.IStandaloneCodeEditor

// The settings store, by the one field read: its type is inferred from
// JavaScript.
function themeName(): string {
  const theme: unknown = Reflect.get(useSettingsStore(), 'theme')
  return typeof theme === 'string' ? theme : ''
}

type Drawn = Parameters<MergeEditor['decorate']>[1][number]

// A drawing in the editor's own words. The scrollbar mark fills its lane.
function editorDecoration({ range, options }: Drawn): monaco.editor.IModelDeltaDecoration {
  const { className, isWholeLine, edgeClassName, rulerColor, isFixedAtEdges } = options
  const fixed = monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges
  const lane = monaco.editor.OverviewRulerLane.Full
  return {
    range,
    options: {
      className,
      ...(isWholeLine === undefined ? {} : { isWholeLine }),
      ...(edgeClassName === undefined ? {} : { linesDecorationsClassName: edgeClassName }),
      ...(rulerColor === undefined ? {} : { overviewRuler: { color: rulerColor, position: lane } }),
      ...(isFixedAtEdges === true ? { stickiness: fixed } : {})
    }
  }
}

// The pane follows the zoom and typeface of code text until it is let go.
function followText(editor: Editor): () => void {
  const scope = effectScope(true)
  scope.run(() => {
    useEditorText({ restingPx: MERGE_EDITOR_OPTIONS.fontSize }).attach(editor, editor)
  })
  return (): void => {
    scope.stop()
  }
}

function viewOf(
  editor: Editor
): Pick<MergeEditor, 'onScroll' | 'onChange' | 'topOf' | 'height'> &
  Pick<MergeEditor, 'scrollTop' | 'scrollTo' | 'reveal' | 'dispose'> {
  const stopText = followText(editor)
  return {
    onScroll: (listener): void => void editor.onDidScrollChange(listener),
    onChange: (listener): void => void editor.onDidChangeModelContent(listener),
    topOf: (line) => editor.getTopForLineNumber(line),
    height: () => editor.getLayoutInfo().height,
    scrollTop: () => editor.getScrollTop(),
    scrollTo: (top): void => {
      editor.setScrollTop(top)
    },
    reveal: (line): void => {
      editor.revealLineInCenter(line)
      editor.setPosition({ lineNumber: line, column: 1 })
      editor.focus()
    },
    dispose: (): void => {
      stopText()
      editor.dispose()
    }
  }
}

// The real editor, by what a merge does with it.
function mergeEditor(editor: Editor): MergeEditor {
  const model = (): monaco.editor.ITextModel | null => editor.getModel()
  return {
    ...viewOf(editor),
    text: () => editor.getValue(),
    setText: (text): void => {
      editor.setValue(text)
    },
    eol: () => model()?.getEOL() ?? '\n',
    lineCount: () => model()?.getLineCount() ?? 0,
    lineEnd: (line) => model()?.getLineMaxColumn(line) ?? 1,
    textIn: (range) => model()?.getValueInRange(range) ?? '',
    rangeOf: (id) => model()?.getDecorationRange(id) ?? null,
    decorate: (removed, added) =>
      model()?.deltaDecorations([...removed], added.map(editorDecoration)) ?? [],
    replace: (range, text): void => {
      editor.executeEdits('merge', [{ range, text, forceMoveMarkers: false }])
    }
  }
}

// Makes the panes' editors: the module names no editor of its own.
export const mergeWorkbench: Workbench = {
  createEditor: (element, text, isReadOnly) => {
    const options = {
      ...MERGE_EDITOR_OPTIONS,
      theme: MONACO_THEME,
      value: text,
      readOnly: isReadOnly
    }
    return mergeEditor(monaco.editor.create(element, options))
  },
  theme: themeName,
  applyTheme: (): void => {
    applyMonacoTheme(themeName())
  }
}
