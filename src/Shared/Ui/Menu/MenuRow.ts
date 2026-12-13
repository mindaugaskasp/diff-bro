// A row of a menu: a top menu or a submenu is a row with rows of its own.
export interface MenuRow {
  readonly label?: string
  readonly keys?: string
  readonly action?: string
  readonly run?: () => void
  readonly items?: readonly MenuRow[]
  readonly ['sep']?: boolean
  readonly ['info']?: boolean
  readonly ['devOnly']?: boolean
}
