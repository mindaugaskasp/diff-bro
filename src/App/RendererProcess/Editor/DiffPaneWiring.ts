import type { Ref } from 'vue'

export interface DiffPaneWiring {
  readonly container: Readonly<Ref<HTMLElement | null>>
  readonly original: Readonly<Ref<string>>
  readonly modified: Readonly<Ref<string>>
  // Monaco's language id.
  readonly language?: Readonly<Ref<string>>
}
