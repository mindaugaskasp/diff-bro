type Fields = Readonly<Record<string, unknown>>

// Notices that could not be delivered, kept until their recipient is next seen.
export interface PendingNotices {
  keep(recipient: string, notice: Fields, now: number): void
  // The notice for one recipient, taken once.
  take(recipient: string, now: number): Fields | null
}
