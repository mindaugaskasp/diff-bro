import * as monaco from 'monaco-editor'
import { watch } from 'vue'
import { fontStack } from '../../../Modules/Settings/renderer'
import { zoomedPx } from '../../../Shared/Kernel/zoomedPx'
import { useUiStore } from '../Window/useUiStore'
import { useEditorFontStore } from '../Settings/useEditorFontStore'

type Editor = Pick<monaco.editor.ICodeEditor, 'updateOptions'>
// The editor whose resting font size is read back.
interface FontSource {
  getOption: (option: monaco.editor.EditorOption.fontInfo) => { readonly fontSize: number }
}

interface Zoomed {
  readonly diffZoom: number
}

interface Held {
  target: Editor | null
  restingSize: number
}

const zoomShell = (): Zoomed => useUiStore()

function followText(...[held, size, face]: [Held, () => number, () => string]): void {
  const zoom = zoomShell()
  watch(
    () => zoom.diffZoom,
    () => {
      if (held.restingSize) held.target?.updateOptions({ fontSize: size() })
    }
  )
  watch(face, () => {
    if (!held.target) return
    held.target.updateOptions({
      fontFamily: face() || monaco.editor.EditorOptions.fontFamily.defaultValue
    })
    monaco.editor.remeasureFonts()
  })
}

// Keeps an editor on the shared zoom of code text and the chosen typeface.
// Without a resting size, Monaco's own is read back once, from the editor
// the text is measured in.
export function useEditorText({ restingPx }: { readonly restingPx?: number } = {}): {
  attach: (editor: Editor, fontSource: FontSource) => void
  detach: () => void
} {
  const zoom = zoomShell()
  const fonts = useEditorFontStore()
  const held: Held = { target: null, restingSize: 0 }
  const size = (): number =>
    restingPx ? restingPx * zoom.diffZoom : zoomedPx(held.restingSize, zoom.diffZoom)
  const face = (): string => fontStack(fonts.family)
  followText(held, size, face)
  return {
    attach: (editor, fontSource): void => {
      held.target = editor
      held.restingSize =
        restingPx ?? fontSource.getOption(monaco.editor.EditorOption.fontInfo).fontSize
      editor.updateOptions({ fontSize: size(), ...(face() ? { fontFamily: face() } : {}) })
    },
    detach: (): void => {
      held.target = null
    }
  }
}
