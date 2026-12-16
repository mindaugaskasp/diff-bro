/* eslint-disable @typescript-eslint/no-unsafe-return -- typescript-eslint reads a dynamic .vue import as any; vue-tsc types it */
import { afterMonaco } from './afterMonaco'

// The views that hold an editor, each its own chunk behind Monaco's.
export const editorViews = {
  SnippetDocument: afterMonaco(async () => import('../Snippets/SnippetDocument.vue')),
  SnippetShotStage: afterMonaco(async () => import('../ImageExport/SnippetShotStage.vue')),
  ComparisonViewers: afterMonaco(async () => import('../Comparison/ComparisonViewers.vue')),
  MergeView: afterMonaco(async () => import('../Merge/MergeMergeView.vue')),
  SingleFileView: afterMonaco(async () => import('../Comparison/SingleFileView.vue'))
}
