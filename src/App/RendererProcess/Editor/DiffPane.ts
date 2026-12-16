import * as monaco from 'monaco-editor'
import { type Ref, ref } from 'vue'
import { diffEditorOptions, diffLineStats } from '../../../Modules/Comparison/renderer'
import { applyMonacoTheme } from './applyMonacoTheme'
import { followEditorText } from './followEditorText'
import { MONACO_THEME } from './monacoTheme'
import { useSettingsStore } from '../Settings/useSettingsStore'

// Side by side only where the panel is wide enough for two readable panes.
const PANE_VIEW = {
  isSideBySide: true,
  shouldIgnoreTrimWhitespace: false,
  shouldWrap: true,
  inlineBelow: 640
}

export interface DiffPaneWiring {
  readonly container: Readonly<Ref<HTMLElement | null>>
  readonly original: Readonly<Ref<string>>
  readonly modified: Readonly<Ref<string>>
  // Monaco's language id.
  readonly language?: Readonly<Ref<string>>
}

type Stats = { additions: number; deletions: number } | null

// The history's diff of two strings, made, fed and let go.
export class DiffPane {
  public readonly stats: Ref<Stats> = ref(null)
  private editor: monaco.editor.IStandaloneDiffEditor | null = null
  private models: monaco.editor.IDiffEditorModel | null = null
  private stopText: (() => void) | null = null

  public constructor(private readonly wiring: DiffPaneWiring) {}

  public create(): void {
    const element = this.wiring.container.value
    if (this.editor || !element) return
    applyMonacoTheme(useSettingsStore().theme)
    const editor = monaco.editor.createDiffEditor(
      element,
      diffEditorOptions({ theme: MONACO_THEME, ...PANE_VIEW })
    )
    this.editor = editor
    this.stopText = followEditorText(editor, editor.getModifiedEditor())
    editor.onDidUpdateDiff(() => {
      this.stats.value = diffLineStats(editor.getLineChanges())
    })
    this.setModels()
  }

  public setModels(): void {
    if (!this.editor) return
    const language = (this.wiring.language?.value ?? '') || 'plaintext'
    const next = {
      original: monaco.editor.createModel(this.wiring.original.value, language),
      modified: monaco.editor.createModel(this.wiring.modified.value, language)
    }
    this.editor.setModel(next)
    this.dropModels()
    this.models = next
  }

  public destroy(): void {
    this.stopText?.()
    this.editor?.dispose()
    this.editor = null
    this.dropModels()
  }

  private dropModels(): void {
    this.models?.original.dispose()
    this.models?.modified.dispose()
    this.models = null
  }
}
