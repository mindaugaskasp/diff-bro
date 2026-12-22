export const SOCKET_LIMITS = {
  idleMs: 150_000,
  // The idle timeout restarts on every byte, so a sender trickling one byte at
  // a time never hits it: one frame has this long to arrive whole.
  frameDeadlineMs: 60_000,
  maxConnections: 32,
  // An accepted socket that says nothing would hold one of those for idleMs.
  firstByteMs: 5000,
  connectMs: 5000,
  // What every connection may buffer together: two whole items and part of a
  // third, whatever each connection's own frame cap allows.
  maxBufferedBytes: 64 * 1024 * 1024
} as const
