type FailureListener = (name: string) => void

const listeners = new Set<FailureListener>()

// A store write main could not make. Persistence cannot reach the window's notice
// without a cycle, so the shell listens here.
export const STORE_FAILURES = {
  listen: (listener: FailureListener): void => {
    listeners.add(listener)
  },
  report: (name: string): void => {
    for (const listener of listeners) listener(name)
  }
}
