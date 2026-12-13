import { onScopeDispose, watch } from 'vue'

// Calls back once a frame while the source holds something, so what is
// drawn beside a target keeps up with it as the layout moves.
export function useFrameFollow<TFollowed>(
  ...[source, onFrame, onNone]: [() => TFollowed | null, (followed: TFollowed) => void, () => void]
): void {
  const frame = { id: 0 }
  watch(
    source,
    (current) => {
      cancelAnimationFrame(frame.id)
      if (current === null) {
        onNone()
        return
      }
      const follow = (): void => {
        onFrame(current)
        frame.id = requestAnimationFrame(follow)
      }
      follow()
    },
    { immediate: true }
  )
  onScopeDispose(() => {
    cancelAnimationFrame(frame.id)
  })
}
