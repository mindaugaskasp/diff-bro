import { effectScope } from 'vue'
import { useEditorText } from './useEditorText'

type Attached = Parameters<ReturnType<typeof useEditorText>['attach']>

// An editor made outside a component's setup has no scope of its own: its
// watchers would outlive it without the stop this hands back.
export function followEditorText(
  ...[editor, fontSource, restingPx]: [...Attached, restingPx?: number]
): () => void {
  const scope = effectScope(true)
  scope.run(() => {
    useEditorText(restingPx === undefined ? {} : { restingPx }).attach(editor, fontSource)
  })
  return (): void => {
    scope.stop()
  }
}
