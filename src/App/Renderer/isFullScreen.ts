import { ref } from 'vue'

const isFull = ref(false)
let isListening = false

// Whether the app's window fills the screen, as main says each time it
// changes. One listener for the app: main offers no way to take one off.
export function isFullScreen(): boolean {
  if (!isListening) {
    isListening = true
    window.api.onFullScreenChange((isNowFull) => {
      isFull.value = isNowFull
    })
  }
  return isFull.value
}
