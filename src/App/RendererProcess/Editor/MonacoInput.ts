import * as monaco from 'monaco-editor'
import { type Ref, ref } from 'vue'
import { applyMonacoTheme } from './applyMonacoTheme'
import { detectIndent } from './detectIndent'
import { MONACO_THEME } from './monacoTheme'
import { followEditorText } from './followEditorText'
import { setEditorLanguage } from './setEditorLanguage'
import { useSettingsStore } from '../Settings/useSettingsStore'

type Editor = monaco.editor.IStandaloneCodeEditor

const FONT_PX = 12.5
const EDITOR_OPTIONS: monaco.editor.IStandaloneEditorConstructionOptions = {
  // Monaco 0.55 types through EditContext; paste, focus and the input
  // tests need the textarea.
  editContext: false,
  theme: MONACO_THEME,
  automaticLayout: true,
  minimap: { enabled: false },
  // With the minimap off, the overview ruler only paints a stock border
  // that reads as a white sliver against the app.
  overviewRulerLanes: 0,
  overviewRulerBorder: false,
  hideCursorInOverviewRuler: true,
  scrollbar: { useShadows: false },
  scrollBeyondLastLine: false,
  contextmenu: false,
  cursorWidth: 1
}

export interface InputWiring {
  readonly container: Readonly<Ref<HTMLElement | null>>
  // Bound both ways.
  readonly content: Ref<string>
  readonly language: Readonly<Ref<string>>
  readonly readOnly?: Readonly<Ref<boolean>>
  readonly options?: monaco.editor.IStandaloneEditorConstructionOptions
}

export interface Cursor {
  readonly line: number
  readonly column: number
}

// The editor of an input, made again whenever a container appears: a
// masked secret unmounts it, never hides it.
export class MonacoInput {
  public readonly ready = ref(false)
  public readonly cursor = ref<Cursor | null>(null)
  private editor: Editor | null = null
  private stopText: (() => void) | null = null

  public constructor(private readonly wiring: InputWiring) {}

  public current(): Editor | null {
    return this.editor
  }

  public isReadOnly(): boolean {
    return this.wiring.readOnly?.value === true
  }

  // The theme is defined first: the editor's option only names it.
  public create(): void {
    const element = this.wiring.container.value
    if (this.editor || !element) return
    applyMonacoTheme(useSettingsStore().theme)
    const editor = monaco.editor.create(element, {
      ...EDITOR_OPTIONS,
      value: this.wiring.content.value,
      language: this.wiring.language.value,
      readOnly: this.isReadOnly(),
      ...this.wiring.options
    })
    this.editor = editor
    this.attach(editor)
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyF, () => {
      this.openFind(!this.isReadOnly())
    })
    this.ready.value = true
  }

  public destroy(): void {
    this.stopText?.()
    this.editor?.dispose()
    this.editor = null
    this.ready.value = false
  }

  public openFind(shouldReplace: boolean): void {
    if (!this.editor) return
    this.editor.focus()
    void this.editor
      .getAction(shouldReplace ? 'editor.action.startFindReplaceAction' : 'actions.find')
      ?.run()
  }

  private attach(editor: Editor): void {
    const { content, language } = this.wiring
    this.stopText = followEditorText(editor, editor, FONT_PX)
    setEditorLanguage(editor, language.value)
    editor.onDidChangeCursorPosition(({ position }) => {
      this.cursor.value = { line: position.lineNumber, column: position.column }
    })
    editor.onDidChangeModelContent(({ isFlush }) => {
      content.value = editor.getValue()
      if (isFlush) detectIndent(editor, language.value)
    })
    // Text can land after the language was picked: the menu's paste is
    // async, and a snippet loads late.
    editor.onDidPaste(() => {
      detectIndent(editor, language.value)
    })
  }
}
