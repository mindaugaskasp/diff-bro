export const SOCKET_LIMITS = {
  idleMs: 150_000,
  // The idle timeout restarts on every byte, so a sender trickling one byte at
  // a time never hits it: one frame has this long to arrive whole.
  frameDeadlineMs: 60_000,
  maxConnections: 32
} as const
