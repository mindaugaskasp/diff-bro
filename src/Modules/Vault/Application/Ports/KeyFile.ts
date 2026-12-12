// The file the vault key is kept in. Absent is its own answer: only a file
// that is truly not there may be made.
export interface KeyFile {
  bytes(): Promise<Uint8Array | 'absent' | 'unreadable'>
  keep(bytes: Uint8Array): Promise<void>
}
