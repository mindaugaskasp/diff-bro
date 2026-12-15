import type { Draft } from '../Draft/Draft'

// A file inside the repository as it stood at a revision. Main reads it later,
// because only main may talk to git.
export interface Revision {
  readonly revision: string
  readonly relPath: string
}

export type Side = string | Revision

export interface SnippetFlags {
  readonly name?: string
  readonly syntax?: string
  readonly tag?: readonly string[]
}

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
  | { readonly name: 'new-snippet'; readonly flags: SnippetFlags; draft?: Draft | null }
  | { readonly name: 'help'; readonly topic: string | null }
  | { readonly name: 'raise' | 'create-snippet' | 'clipboard-save' | 'mcp' }

// A launch as read: the command to route, or why there is none. Both are null
// for a launch that carried no command at all.
export interface Launch {
  readonly command: Command | null
  readonly error: string | null
}
