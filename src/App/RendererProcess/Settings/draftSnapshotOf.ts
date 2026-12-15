import { toRaw } from 'vue'
import type { DraftSnapshot } from './DraftSnapshot'
import { draftedSettingsOf } from './draftedSettingsOf'
import type { DraftStores } from './draftStores'

interface Reading {
  readonly isLive: boolean
}

// The drafted values: live, so a computed over them follows every edit, or
// copied, so later edits cannot reach the copy.
export function draftSnapshotOf(stores: DraftStores, { isLive }: Reading): DraftSnapshot {
  const read = <TState extends object>(state: TState): TState => (isLive ? state : toRaw(state))
  const snapshot: DraftSnapshot = {
    settings: draftedSettingsOf(read(stores.settings.$state)),
    font: { ...read(stores.font.$state) },
    email: { ...read(stores.email.$state) },
    ['offerTours']: stores.tour.offerTours,
    ['showTips']: stores.tour.tips.on,
    zoom: stores.shell.diffZoom
  }
  return isLive ? snapshot : structuredClone(snapshot)
}
