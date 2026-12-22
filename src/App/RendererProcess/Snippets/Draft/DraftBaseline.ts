import type { ComputedRef, Ref } from 'vue'

export interface DraftBaseline {
  readonly baseline: { name: string; content: string; tags: string[] }
  readonly tags: Ref<string[]>
  setTags: (next: string[]) => void
  readonly isDirty: ComputedRef<boolean>
}
