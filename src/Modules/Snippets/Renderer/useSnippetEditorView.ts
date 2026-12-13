import { type Ref, nextTick, ref, watch } from 'vue'

// Which of the editor's two views is on screen. Monaco measures nothing
// while hidden and comes back blank, so each change of view lays it out
// again.
export function useSnippetEditorView({
  layout,
  toggleReveal
}: {
  readonly layout: () => void
  // Unmasks a secret snippet.
  readonly toggleReveal: () => void
}): { plain: Ref<boolean>; revealAndLayout: () => void } {
  const plain = ref(false)
  watch(plain, (isPlain) => {
    if (isPlain) void nextTick(layout)
  })
  return {
    plain,
    revealAndLayout: (): void => {
      toggleReveal()
      void nextTick(layout)
    }
  }
}
