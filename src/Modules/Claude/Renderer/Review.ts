// The tab on screen, as the bar over a proposal under review needs it.
export interface Review {
  readonly tabId: string | null
  readonly isSnippet: boolean
  // What the tab was saved as, once it has been.
  readonly savedId: string | null
}
