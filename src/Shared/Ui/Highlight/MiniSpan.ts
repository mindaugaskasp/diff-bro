export interface MiniSpan {
  readonly text: string
  // One of the five roles the --syn-* tokens paint, or '' for plain.
  readonly role: string
}
