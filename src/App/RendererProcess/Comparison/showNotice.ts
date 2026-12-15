import { useDiffStore } from './useDiffStore'

// The app's one notice line, still owned by the legacy comparison store.
export function showNotice(text: string): void {
  useDiffStore().showNotice(text)
}
