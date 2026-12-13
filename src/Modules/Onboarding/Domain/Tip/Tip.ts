// One daily tip. Show me rings its target, once what it needs is open.
export interface Tip {
  readonly id: string
  // A release's own tip, first in line while that release runs.
  readonly ['release']?: boolean
  readonly introducedIn?: string
  readonly titleKey: string
  readonly bodyKey: string
  readonly tokens?: readonly string[]
  readonly show?: {
    readonly target: string
    readonly noteKey: string
    readonly prepare?: 'search' | 'snippets'
    readonly side?: string
  }
}

// The tips as the progress file keeps them.
export interface TipState {
  ['on']: boolean
  // Closed with "Knew this already".
  known: string[]
  seen: string[]
  // The local date a tip last showed.
  shownOn: string | null
  // The day a fresh install began.
  since: string | null
}
