import { onBeforeUnmount } from 'vue'

// A modal remembers what held focus as it opens, and hands focus back as it
// closes, unless that has left the page meanwhile.
export function useFocusReturn(): void {
  const opener = document.querySelector<HTMLElement>(':focus')
  onBeforeUnmount(() => {
    if (opener?.isConnected) opener.focus()
  })
}
