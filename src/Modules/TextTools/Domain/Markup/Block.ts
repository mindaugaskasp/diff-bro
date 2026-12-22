import type { Inline } from './Inline'
import type { BulletEntry } from './BulletEntry'

export type Align = 'left' | 'center' | 'right' | null

// A parsed Jira or Markdown document is a run of these. Both dialects share the
// tree, so one renderer draws either.
export type Block =
  | { readonly type: 'heading'; readonly level: number; readonly inlines: Inline[] }
  | { readonly type: 'paragraph'; readonly lines: Inline[][] }
  | { readonly type: 'list'; readonly isOrdered: boolean; readonly items: BulletEntry[] }
  | {
      readonly type: 'table'
      readonly align: Align[]
      readonly head: Inline[][]
      readonly rows: Inline[][][]
    }
  | { readonly type: 'quote'; readonly children: Block[] }
  | { readonly type: 'code'; readonly code: string }
