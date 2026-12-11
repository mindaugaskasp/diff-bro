const REANNOUNCE_MS = 60_000
const EXPIRE_MS = 10_000
const INTERFACE_POLL_MS = 5000

export interface SessionTasks {
  readonly announce: () => void
  readonly expire: () => void
  readonly poll: () => void
}

// What the session does on its own while sharing is on: it announces itself
// again each minute, forgets peers that went quiet, and watches for the
// machine changing networks.
export function sessionTimers(tasks: SessionTasks): ReturnType<typeof setInterval>[] {
  return [
    setInterval(tasks.announce, REANNOUNCE_MS),
    setInterval(tasks.expire, EXPIRE_MS),
    setInterval(tasks.poll, INTERFACE_POLL_MS)
  ]
}
