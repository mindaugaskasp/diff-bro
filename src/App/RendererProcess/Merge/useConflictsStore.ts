import { type MergeClient, createConflictsStore } from '../../../Modules/Merge/renderer'

const client: Omit<MergeClient, 'saveMerge' | 'cancelMerge'> = {
  conflictRows: (request) => window.api.conflictRows(request),
  takeConflictSide: (request) => window.api.takeConflictSide(request),
  openConflict: (request) => window.api.openConflict(request),
  endMergeWalk: (request) => window.api.endMergeWalk(request)
}

export const useConflictsStore = createConflictsStore({ client })
