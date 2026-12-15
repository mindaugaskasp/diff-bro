import { createPasteToCompareStore } from '../../../Modules/Comparison/renderer'
import { sideOf } from './sideOf'
import { useDiffStore } from './useDiffStore'

export const usePasteToCompareStore = createPasteToCompareStore({
  comparison: () => useDiffStore(),
  clipboard: {
    readText: async () => window.api.readText(),
    files: async () => (await window.api.readClipboardFiles()).map(sideOf)
  }
})
