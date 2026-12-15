// The file manager sends one open for each file; those that arrive within a
// span of each other were opened together, and are delivered as one batch.
export function batchOpenFiles(
  deliver: (paths: string[]) => void,
  spanMs: number
): (path: string) => void {
  let pending: string[] = []
  let timer: ReturnType<typeof setTimeout> | undefined
  return (path) => {
    pending.push(path)
    clearTimeout(timer)
    timer = setTimeout(() => {
      const batch = pending
      pending = []
      deliver(batch)
    }, spanMs)
  }
}
