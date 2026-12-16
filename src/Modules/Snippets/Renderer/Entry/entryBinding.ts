import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import type { SnippetDesk } from '../Library/SnippetDesk'

// What an entry's boxes are sealed under now: the binding that holds its
// secret flag, or the older one for an entry not yet moved to it.
export function entryBinding(
  desk: Pick<SnippetDesk, 'bindingOf'>,
  entry: SnippetEntry & { readonly id: string },
  isSecret: boolean | undefined = entry.binding === 2 ? entry.secret : undefined
): string {
  return desk.bindingOf({
    id: entry.id,
    salt: entry.aadSalt ?? '',
    createdAt: entry.createdAt ?? 0,
    isSecret
  })
}
