import { isValidEntry } from '../Domain/Offer/isValidEntry'
import type { Sharing } from './Ports/Sharing'
import type { Opened } from '../Domain/Offer/Offer'

// What a sealed file opens to, or null. A header naming a sender is no proof
// of who sealed what follows: the signer must be who it was said to be from.
export async function openedOffer(
  sharing: Sharing,
  kept: { readonly sealed: unknown; readonly fromFp: string }
): Promise<Opened | null> {
  const opened = await sharing.openedEntry(kept.sealed)
  if (!opened || !isValidEntry(opened.entry) || opened.signer !== kept.fromFp) return null
  return { entry: opened.entry, from: opened.from, fp: opened.signer }
}
