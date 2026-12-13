import { ref } from 'vue'

// Main's word that a newer build replaced the one running, for the whole
// window: the notice that shows it may be mounted after it was said.
export const appUpdateNews = {
  version: ref<string | null>(null),
  // A restart was asked for and a snippet's unsaved changes stood in its way.
  isBlocked: ref(false),
  listen(subscribe: (listener: (version: string) => void) => void): void {
    subscribe((version) => {
      appUpdateNews.version.value = version
      appUpdateNews.isBlocked.value = false
    })
  }
}
