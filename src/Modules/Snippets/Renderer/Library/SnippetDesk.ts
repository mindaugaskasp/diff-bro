import type { Result } from '../../../../Shared/Kernel/Result'

export interface Box {
  readonly iv: string
  readonly ['data']: string
}

// Sealing with the vault key, which is main's: a window never holds it.
export interface Cipher {
  readonly seal: (text: string, bound: string) => Promise<Result<Box, string>>
  // Null is a box that does not open; an error is the key or the request.
  readonly open: (box: Box, bound: string) => Promise<Result<string | null, string>>
}

// Saved diffs draw from the same tag registry, so a tag that goes leaves
// them too.
interface TaggedDiffs {
  readonly countTagged: (tag: string) => number
  readonly removeTagged: (tag: string) => void
  readonly dropTag: (tag: string) => void
}

// What the library reaches of the rest of the window.
export interface SnippetDesk {
  readonly detect: (content: string) => string
  // What a box is bound to: the vault's rule, which main checks against. With
  // the secret flag, the binding that holds it; without, the older one.
  readonly bindingOf: (bound: {
    readonly id: string
    readonly salt: string
    readonly createdAt: number
    readonly isSecret?: boolean | undefined
  }) => string
  // The file the person picked, or null when the picker was closed.
  readonly pickTextFile: () => Promise<{
    readonly name?: unknown
    readonly content?: unknown
  } | null>
  readonly trustedKeys: () => Promise<readonly { fingerprint: string; label: string }[]>
  readonly refusalText: (code: string) => string
  readonly markNewRow: (id: string) => void
  // Out of the sidebar filter, which would otherwise hide every row behind
  // a tag with no chip left.
  readonly forgetSidebarTag: (tag: string) => void
  readonly savedDiffs: TaggedDiffs
  // What is stored is there but no library: a write would replace it.
  readonly isLibraryUnreadable?: () => boolean
  readonly notify?: (text: string) => void
}
