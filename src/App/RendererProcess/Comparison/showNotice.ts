import { useDiffStore } from './useDiffStore'

// The app's one notice line, owned by the comparison store.
export function showNotice(text: string): void {
  useDiffStore().showNotice(text)
}
