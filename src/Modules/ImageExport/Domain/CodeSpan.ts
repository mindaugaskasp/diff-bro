import type { SyntaxRole } from './roleOf'

export interface CodeSpan {
  readonly text: string
  readonly role: SyntaxRole
}
