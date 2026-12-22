import { type Ref, onBeforeUnmount, onMounted, watch } from 'vue'
import { DiffPane } from './DiffPane'
import type { DiffPaneWiring } from './DiffPaneWiring'

// A read-only diff of two strings, the history's pane. Its container goes
// while a secret is masked, and the editor with it: plaintext never sits
// in the page behind a display:none.
export function useMonacoDiffPane(wiring: DiffPaneWiring): {
  stats: DiffPane['stats'] extends Ref<infer TStats> ? Ref<TStats> : never
} {
  const pane = new DiffPane(wiring)
  onMounted(() => {
    pane.create()
  })
  watch(wiring.container, (element) => {
    if (element) pane.create()
    else pane.destroy()
  })
  watch([wiring.original, wiring.modified], () => {
    pane.setModels()
  })
  onBeforeUnmount(() => {
    pane.destroy()
  })
  return { stats: pane.stats }
}
