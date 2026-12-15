import { defineStore } from 'pinia'
import { closeActions } from '../Closing/closeActions'
import { closeRequests } from '../Closing/closeRequests'
import { markActions } from './markActions'
import { openActions } from '../Opening/openActions'
import { roomActions } from '../Capacity/roomActions'
import { sessionReads } from '../Session/sessionReads'
import { sessionWrites } from '../Session/sessionWrites'
import { snippetTabActions } from '../SnippetTab/snippetTabActions'
import { startActions } from '../Opening/startActions'
import { switchActions } from '../Switching/switchActions'
import { firstTabActions } from '../Opening/firstTabActions'
import { nameActions } from '../Name/nameActions'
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
