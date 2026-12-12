import { STREAMED_LIMITS } from './streamedLimits'

export interface ToolbarState {
  readonly isStreamed: boolean
  readonly hasUnsavedWork: boolean
  readonly canSave: boolean
  readonly isReady: boolean
  readonly comparableKind: unknown
  readonly isSavedDiff: boolean
  readonly isPaste: boolean
  readonly canExportImage: boolean
  readonly isSpreadsheet: boolean
  // The tab is reviewing a proposal.
  readonly isProposal?: boolean | undefined
}

export interface ToolbarAction {
  // Also the id of the command it runs.
  readonly id: string
  readonly labelKey: string
  readonly tipKey: string
  // Every row has one: it is all an unlabelled action draws.
  readonly icon: string
  readonly isDisabled: boolean
  // It draws its word beside the icon.
  readonly isLabelled?: boolean
  // The control is in the state it switches to, so the bar shows it lit.
  readonly isActive?: boolean
  // It never folds into the overflow menu.
  readonly isPinned: boolean
}

function savingTipKey(state: ToolbarState): string {
  if (state.isStreamed) return STREAMED_LIMITS.save
  return state.canSave && !state.hasUnsavedWork
    ? 'appToolbar.tips.alreadySaved'
    : 'appToolbar.tips.save'
}

function copyTipKey(state: ToolbarState): string {
  if (state.isStreamed) return STREAMED_LIMITS.copy
  return state.comparableKind === 'text' ? 'appToolbar.tips.copy' : 'appToolbar.tips.copyTextOnly'
}

// A grid has no line selection to narrow the picture to, so its tip does
// not promise one.
function captureTipKey(state: ToolbarState): string {
  if (!state.canExportImage) return 'appToolbar.tips.captureNeedsFiles'
  return state.isSpreadsheet ? 'appToolbar.tips.captureGrid' : 'appToolbar.tips.capture'
}

// Paste mode is a mode, so the control that entered it stays lit, and its
// icon names where it leads, as its label does.
const pasteRow = (state: ToolbarState): ToolbarAction => ({
  id: 'toggle-paste',
  labelKey: state.isPaste ? 'appToolbar.fileMode' : 'appToolbar.pasteMode',
  tipKey: state.isPaste ? 'appToolbar.tips.backToFiles' : 'appToolbar.tips.comparePasted',
  icon: state.isPaste ? 'file' : 'clipboard',
  isDisabled: false,
  isActive: state.isPaste,
  isPinned: false
})

const savingRow = (state: ToolbarState): ToolbarAction => ({
  id: 'save',
  labelKey: 'common.save',
  tipKey: savingTipKey(state),
  icon: 'save',
  isDisabled: !state.hasUnsavedWork,
  isLabelled: true,
  isPinned: true
})

const shareRow = (state: ToolbarState): ToolbarAction => ({
  id: 'share-current',
  labelKey: 'appToolbar.share',
  tipKey: state.isStreamed ? STREAMED_LIMITS.share : 'appToolbar.tips.share',
  icon: 'share',
  isDisabled: !state.canSave,
  isPinned: false
})

const copyRow = (state: ToolbarState): ToolbarAction => ({
  id: 'copy-diff',
  labelKey: 'appToolbar.copyDiff',
  tipKey: copyTipKey(state),
  icon: 'copy',
  isDisabled: !state.isReady || state.comparableKind !== 'text',
  isPinned: false
})

const captureRow = (state: ToolbarState): ToolbarAction => ({
  id: 'export-image',
  labelKey: 'appToolbar.capture',
  tipKey: captureTipKey(state),
  icon: 'image',
  isDisabled: !state.canExportImage,
  isPinned: false
})

// The toolbar's document actions as rows, in the order they stand on the
// bar. One source feeds the bar and the overflow menu, so a folded action
// never says something its inline twin does not. The input mode is for
// setting a comparison up: a saved diff has none to switch.
export function toolbarActions(state: ToolbarState): ToolbarAction[] {
  return [
    ...(state.isSavedDiff ? [] : [pasteRow(state)]),
    ...(state.isProposal === true ? [] : [savingRow(state)]),
    shareRow(state),
    copyRow(state),
    captureRow(state)
  ]
}
