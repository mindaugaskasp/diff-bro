import { createComparisonStore } from '../../../Modules/Comparison/renderer'
import { comparisonLibrary } from './comparisonLibrary'
import { comparisonFiles, comparisonOutlet } from './comparisonOutlets'
import { comparisonAdapters, comparisonFormatter, comparisonSemantics } from './comparisonSemantics'

export const useDiffStore = createComparisonStore({
  files: comparisonFiles,
  outlet: comparisonOutlet,
  adapters: comparisonAdapters,
  semantics: comparisonSemantics,
  formatter: comparisonFormatter,
  library: comparisonLibrary
})
