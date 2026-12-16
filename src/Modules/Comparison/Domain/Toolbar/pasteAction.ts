import type { ToolbarAction, ToolbarState } from './toolbarActions'

// Paste mode is a mode, so the control that entered it stays lit, and its
// icon names where it leads, as its label does. It is for setting a
// comparison up: a saved diff has none to switch.
export function pasteAction(state: ToolbarState): ToolbarAction | null {
  if (state.isSavedDiff) return null
  return {
    id: 'toggle-paste',
    labelKey: state.isPaste ? 'appToolbar.fileMode' : 'appToolbar.pasteMode',
    tipKey: state.isPaste ? 'appToolbar.tips.backToFiles' : 'appToolbar.tips.comparePasted',
    icon: state.isPaste ? 'file' : 'clipboard',
    isDisabled: false,
    isActive: state.isPaste,
    isPinned: true
  }
}
