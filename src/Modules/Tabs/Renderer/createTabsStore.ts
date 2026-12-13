import { defineStore } from 'pinia'
import { closeActions } from './closeActions'
import { closeRequests } from './closeRequests'
import { markActions } from './markActions'
import { openActions } from './openActions'
import { roomActions } from './roomActions'
import { sessionReads } from './sessionReads'
import { sessionWrites } from './sessionWrites'
import { snippetTabActions } from './snippetTabActions'
import { startActions } from './startActions'
import { switchActions } from './switchActions'
import { firstTabActions } from './firstTabActions'
import { nameActions } from './nameActions'
import { tabReaders } from './tabReaders'
import type { TabsPorts } from './TabsPorts'
import type { TabsState, TabsStoreDefinition } from './TabsStore'

// Several comparisons open at once. The comparison's own store stays the
// document on screen, and a tab is the snapshot that goes in and out of
// it: only the tab in front holds editor models.
export function createTabsStore(ports: TabsPorts): TabsStoreDefinition {
  return defineStore('tabs', {
    state: (): TabsState => ({
      tabs: [],
      activeId: null,
      pendingClose: null,
      pendingEvict: null,
      isSessionRead: false,
      sessionDropped: 0
    }),
    getters: tabReaders(ports),
    actions: {
      ...firstTabActions(ports),
      ...switchActions(ports),
      ...nameActions(ports),
      ...openActions(ports),
      ...startActions(ports),
      ...snippetTabActions(ports),
      ...closeActions(ports),
      ...closeRequests(),
      ...roomActions(ports),
      ...markActions(ports),
      ...sessionWrites(ports),
      ...sessionReads(ports)
    }
  })
}
