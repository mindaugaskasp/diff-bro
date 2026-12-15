import { type Ref, onBeforeUnmount, ref, watch } from 'vue'

// Past this, parsing and shaping the text on every key is felt.
const LARGE_CHARS = 20_000
const PAUSE_MS = 120

// The text as what is worked out from it reads it: at once while it is
// small, once typing pauses when it is large.
export function useSettledText(text: Readonly<Ref<string>>): Readonly<Ref<string>> {
  const settled = ref(text.value)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(text, (next) => {
    clearTimeout(timer)
    if (next.length <= LARGE_CHARS) settled.value = next
    else
      timer = setTimeout(() => {
        settled.value = next
      }, PAUSE_MS)
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
  })
  return settled
}
