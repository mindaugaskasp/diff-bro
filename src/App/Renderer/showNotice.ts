import { useDiffStore } from '../../renderer/src/stores/diffStore.js'

// The app's one notice line, still owned by the legacy comparison store.
export function showNotice(text: string): void {
  useDiffStore().showNotice(text)
}
