// The version on disk the first time it differs from what was last said,
// and nothing otherwise: a bundle swapped back to the running one says
// nothing.
export function createUpdateCheck({
  running,
  read
}: {
  readonly running: string
  readonly read: () => string | null
}): () => string | null {
  const reported = { version: running }
  return () => {
    const onDisk = read()
    if (!onDisk || onDisk === reported.version) return null
    reported.version = onDisk
    return onDisk === running ? null : onDisk
  }
}
