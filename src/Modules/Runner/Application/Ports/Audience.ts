// The window a run reports to.
export interface Audience {
  readonly id: number
  isGone(): boolean
  send(name: 'run:output' | 'run:exit', report: Readonly<Record<string, unknown>>): void
  onGone(listener: () => void): void
}
