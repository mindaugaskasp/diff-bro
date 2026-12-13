import { canAddTab } from '../../Domain/Capacity/canAddTab'
import { recyclableTab } from '../../Domain/Opening/recyclableTab'
import { isTabUnsaved } from '../Closing/isTabUnsaved'
import type { TabsPorts } from './TabsPorts'
import type { TabsGetters } from './TabsStore'

export function tabReaders(ports: TabsPorts): TabsGetters {
  return {
    activeTab: (state) => state.tabs.find((tab) => tab.id === state.activeId) ?? null,
    canAdd: (state) => canAddTab(state.tabs),
    canHost: (state) => (isTransient) =>
      canAddTab(state.tabs) || (isTransient && recyclableTab(state.tabs, state.activeId) !== null),
    isVisible: (state) => state.tabs.length > 0,
    isUnsaved: (state) => (tab) => isTabUnsaved(tab, state.activeId, ports.document),
    liveDocument: () => ({
      snapshot: ports.document.snapshot(),
      diffSaved: ports.document.isSaved()
    })
  }
}
