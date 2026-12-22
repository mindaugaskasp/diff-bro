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
