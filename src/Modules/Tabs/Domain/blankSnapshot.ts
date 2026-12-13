import type { TabSnapshot } from './TabSnapshot'

interface CarriedView {
  readonly ['renderSideBySide']?: boolean | undefined
  readonly ['ignoreTrimWhitespace']?: boolean | undefined
}

// An empty comparison, spelled out in full so that restoring one never
// has to turn what is missing into nothing. How the last one was viewed
// carries over: a new tab does not undo the choice of split view.
export function blankSnapshot(view: CarriedView = {}): TabSnapshot {
  return {
    mode: 'files',
    left: null,
    right: null,
    pasteLeft: '',
    pasteRight: '',
    pasteLeftFile: null,
    pasteRightFile: null,
    pasteLeftName: '',
    pasteRightName: '',
    renderSideBySide: view.renderSideBySide ?? true,
    ignoreTrimWhitespace: view.ignoreTrimWhitespace ?? false,
    semanticView: false
  }
}
