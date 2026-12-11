// Runs once, a while after the first of a burst of calls: one spoofed packet
// can carry many records, and each would otherwise do the work again.
export function burstRunner(run: () => void, delayMs: number): () => void {
  const held: { timer: ReturnType<typeof setTimeout> | null } = { timer: null }
  return () => {
    held.timer ??= setTimeout(() => {
      held.timer = null
      run()
    }, delayMs)
  }
}
