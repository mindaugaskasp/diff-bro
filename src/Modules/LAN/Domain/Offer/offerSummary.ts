import type { OfferSummary } from './Offer'
import type { Opened } from './Offer'

export function offerSummary(
  kept: { readonly id: string; readonly receivedAt: number },
  { entry, from, fp: fingerprint }: Opened
): OfferSummary {
  const { kind, name, expiresAt } = entry
  return { id: kept.id, kind, name, from, fp: fingerprint, receivedAt: kept.receivedAt, expiresAt }
}
