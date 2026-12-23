import type { Draft } from '../Draft/Draft'
import type { Revision } from './Revision'
import type { SnippetFlags } from './SnippetFlags'

export type Side = string | Revision

// The renderer reads a comparison's throwaway mark under this name.
type Throwaway = Readonly<Record<'transient', boolean>>

export type Command =
  | ({ readonly name: 'compare'; readonly files: readonly Side[] } & Throwaway)
  | { readonly name: 'open-with'; readonly files: readonly string[] }
  | {
      readonly name: 'merge'
      readonly local: string
      readonly remote: string
      readonly merged: string
    }
  | { readonly name: 'backup'; readonly path: string }
  | { readonly name: 'add-trusted-key'; readonly path: string }
  | { readonly name: 'import-shared-diff'; readonly path: string }
  | { readonly name: 'new-snippet'; readonly flags: SnippetFlags; draft?: Draft | null }
  | { readonly name: 'help'; readonly topic: string | null }
  | { readonly name: 'raise' | 'create-snippet' | 'clipboard-save' | 'mcp' }
