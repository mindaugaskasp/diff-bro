// A working copy as it was read: sized before it is read, so the ceiling
// bounds what reaches memory. No bytes when it is too big or unreadable.
export interface WorkingCopy {
  readonly size?: number | undefined
  readonly bytes: Uint8Array | null
}
