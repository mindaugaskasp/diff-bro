// One choice of a row's action menu.
export interface MenuAction {
  readonly action: string
  readonly label: string
  readonly icon: string
  readonly keys?: string
  readonly ['disabled']?: boolean
}
