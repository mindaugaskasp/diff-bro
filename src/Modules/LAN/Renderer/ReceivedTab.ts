// The tab on screen, as the bar over something received needs it.
export interface ReceivedTab {
  readonly tabId: string | null
  readonly isSnippet: boolean
  // What the tab was saved as, once it has been.
  readonly savedId: string | null
}
