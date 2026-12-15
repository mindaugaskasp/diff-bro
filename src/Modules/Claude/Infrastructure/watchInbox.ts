const SETTLE_MS = 150

export interface InboxWatch {
  // Makes the folder and tells of every change in it.
  readonly watchFolder: (directory: string, onChange: () => void) => void
  readonly announce: () => void
}

// Tells the app when the inbox changes: the server is another process, and
// leaves its proposals as files. A burst of writes is announced once.
export function watchInbox(directory: string, { watchFolder, announce }: InboxWatch): void {
  let pending: ReturnType<typeof setTimeout> | null = null
  watchFolder(directory, () => {
    pending ??= setTimeout(() => {
      pending = null
      announce()
    }, SETTLE_MS)
  })
}
