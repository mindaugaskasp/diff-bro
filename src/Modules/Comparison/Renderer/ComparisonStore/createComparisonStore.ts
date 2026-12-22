import { defineStore } from 'pinia'
import { cachedPorts } from './cachedPorts'
import type { ComparisonState } from './ComparisonState'
import type { ComparisonStoreDefinition } from './ComparisonStore'
import { clipboardActions } from '../Paste/clipboardActions'
import { copyActions } from '../Outlet/copyActions'
import { diskActions } from '../DiskChange/diskActions'
import { drawActions } from './drawActions'
import { exportActions } from '../Outlet/exportActions'
import { formatActions } from '../FormatHint/formatActions'
import { keepActions } from './keepActions'
import { libraryActions } from './libraryActions'
import { openActions } from '../Opening/openActions'
import { pasteActions } from '../Paste/pasteActions'
import { patchActions } from '../Outlet/patchActions'
import { promptActions } from '../Opening/promptActions'
import { sideReaders } from './sideReaders'
import { viewReaders } from './viewReaders'
import type { ComparisonStorePorts } from './ComparisonStorePorts'

// What waits on a prompt or on main.
const waitingState = (): Pick<
  ComparisonState,
  | 'pendingReplace'
  | 'replaceAfterSave'
  | 'pendingPick'
  | 'pickAfterSave'
  | 'openingSide'
  | 'readingSide'
> => ({
  pendingReplace: null,
  replaceAfterSave: null,
  pendingPick: null,
  pickAfterSave: null,
  openingSide: null,
  readingSide: null
})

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
  ...waitingState(),
  diffSaved: false,
  diffRevision: 0,
  changeStep: null,
  dismissedFormatHint: { left: null, right: null }
})

// What is being compared: the two sides, the viewer that reads them, the
// prompts before work is thrown away, and what leaves through the
// clipboard and the export.
export function createComparisonStore(given: ComparisonStorePorts): ComparisonStoreDefinition {
  const ports = cachedPorts(given)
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
