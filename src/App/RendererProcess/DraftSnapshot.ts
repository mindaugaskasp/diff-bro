import type { DraftStores } from './draftStores'
import type { DRAFTED_SETTINGS } from './draftedSettings'

type State<TStore extends keyof DraftStores> = DraftStores[TStore]['$state']

export type DraftedSettings = Pick<State<'settings'>, (typeof DRAFTED_SETTINGS)[number]>

// What the dialog edits, as it stood: what a discard puts back.
export interface DraftSnapshot {
  readonly settings: DraftedSettings
  readonly font: State<'font'>
  readonly email: State<'email'>
  readonly ['offerTours']: boolean
  readonly ['showTips']: boolean
  readonly zoom: number
}
