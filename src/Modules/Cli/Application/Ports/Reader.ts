import type { Term } from '../../Domain/Terminal/Term'

// Whoever answers the conversation: a person at a terminal, or a pipe.
export interface Reader {
  readonly isTerminal: boolean
  readonly term: Term
  // Whether there is a library of names to complete against.
  hasNames(): boolean
  // Null is giving up: end of input, or Ctrl+C.
  ask(question: string, isCompleting?: boolean): Promise<string | null>
  // Everything a pipe carries.
  wholeInput(): Promise<string>
  show(text: string): void
  close(): void
}
