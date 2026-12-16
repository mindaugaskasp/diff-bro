import { type Component, defineAsyncComponent } from 'vue'
import { monacoReady } from './monacoReady'

// A view that holds an editor, loaded only once Monaco is set up: nothing
// that reaches Monaco is imported on the window's way to its first paint.
export function afterMonaco<TComponent extends Component>(
  load: () => Promise<{ default: TComponent }>
): TComponent {
  return defineAsyncComponent(async () => {
    await monacoReady()
    return load()
  })
}
