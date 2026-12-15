import { type Ref, onMounted, ref } from 'vue'
import type { FolderPlace } from './FolderPlace'

export interface FolderShown {
  readonly dir: Ref<string>
  readonly isDefault: Ref<boolean>
  readonly refresh: () => Promise<void>
}

export function useFolderPlace(place: () => Promise<FolderPlace | null>): FolderShown {
  const dir = ref('')
  const isDefault = ref(true)
  const refresh = async (): Promise<void> => {
    const shown = await place()
    if (shown === null) return
    dir.value = shown.dir
    isDefault.value = shown.isDefault
  }
  onMounted(() => void refresh())
  return { dir, isDefault, refresh }
}
