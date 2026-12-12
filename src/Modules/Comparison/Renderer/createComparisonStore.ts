import { defineStore } from 'pinia'
import type { ComparisonStorePorts } from './ComparisonPorts'
import type { ComparisonState } from './ComparisonState'
import type { ComparisonStoreDefinition } from './ComparisonStore'
import { clipboardActions } from './clipboardActions'
import { copyActions } from './copyActions'
import { diskActions } from './diskActions'
import { drawActions } from './drawActions'
import { exportActions } from './exportActions'
import { formatActions } from './formatActions'
import { keepActions } from './keepActions'
import { libraryActions } from './libraryActions'
import { openActions } from './openActions'
import { pasteActions } from './pasteActions'
import { patchActions } from './patchActions'
import { promptActions } from './promptActions'
import { sideReaders } from './sideReaders'
import { viewReaders } from './viewReaders'

const emptyState = (): ComparisonState => ({
  left: null,
  right: null,
  renderSideBySide: true,
  diagramFocus: true,
  semanticView: false,
  structureShowAll: false,
  ignoreTrimWhitespace: false,
  mode: 'files',
  pasteLeft: '',
  pasteRight: '',
  pasteLeftFile: null,
  pasteRightFile: null,
  pasteLeftName: '',
  pasteRightName: '',
  stats: null,
  notice: null,
  diskNotice: null,
  cliBlocked: null,
  blockedFiles: [],
  showSaveDialog: false,
  pendingReplace: null,
  replaceAfterSave: null,
  pendingPick: null,
  pickAfterSave: null,
  diffSaved: false,
  diffRevision: 0,
  dismissedFormatHint: { left: null, right: null }
})

// What is being compared: the two sides, the viewer that reads them, the
// prompts before work is thrown away, and what leaves through the
// clipboard and the export.
export function createComparisonStore(ports: ComparisonStorePorts): ComparisonStoreDefinition {
  return defineStore('diff', {
    state: emptyState,
    actions: {
      ...sideReaders(ports),
      ...viewReaders(ports),
      ...openActions(ports),
      ...promptActions(),
      ...pasteActions(ports),
      ...clipboardActions(),
      ...diskActions(ports),
      ...keepActions(),
      ...formatActions(ports),
      ...copyActions(ports),
      ...exportActions(ports),
      ...patchActions(ports),
      ...drawActions(),
      ...libraryActions(ports)
    }
  })
}
