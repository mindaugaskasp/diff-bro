import { type MergeClient, createMergeStore } from '../../../Modules/Merge/renderer'

const client: Pick<MergeClient, 'saveMerge' | 'cancelMerge'> = {
  saveMerge: (request) => window.api.saveMerge(request),
  cancelMerge: (request) => window.api.cancelMerge(request)
}

export const useMergeStore = createMergeStore({ client })
