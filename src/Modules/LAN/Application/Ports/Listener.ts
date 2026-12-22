export interface Listener {
  // Null when no address could be bound.
  readonly port: number | null
  close(): Promise<unknown>
}
