// One entry of the in-app menu bar. An entry names an action; it never calls a
// store. The flags keep the names the menu bar and the palette read.
export interface AppMenuEntry {
  readonly label?: string
  readonly keys?: string
  // Longer names the palette finds the entry by and never shows.
  readonly aliases?: readonly string[]
  readonly run?: () => void
  readonly items?: readonly AppMenuEntry[]
  readonly ['sep']?: boolean
  readonly ['devOnly']?: boolean
  readonly ['paletteHidden']?: boolean
  readonly ['info']?: boolean
}

export interface AppMenuSection {
  readonly id: string
  readonly label: string
  readonly items: readonly AppMenuEntry[]
}

export type Dispatch = (action: string) => void
