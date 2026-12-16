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
  isLabelled: true,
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
// bar: what leaves the app, then the primary last. One source feeds the bar
// and the overflow menu, so a folded action never says something its inline
// twin does not.
export function toolbarActions(state: ToolbarState): ToolbarAction[] {
  return [
    copyRow(state),
    captureRow(state),
    shareRow(state),
    ...(state.isProposal === true ? [] : [savingRow(state)])
  ]
}
