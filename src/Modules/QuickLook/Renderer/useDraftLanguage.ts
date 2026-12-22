import { type ComputedRef, type Ref, computed, ref, watch } from 'vue'
import type { ComposeLanguages } from './ComposeLanguages'

// The draft keeps auto: a language chosen for it would override the
// library's own detection and cost the snippet its highlighting.
const AUTO = 'auto'
const DETECT_IDLE_MS = 250

interface DraftLanguage {
  readonly language: Ref<string>
  readonly resolved: ComputedRef<string>
  stop: () => void
  reset: (language: string | undefined) => void
}

// Detection reads the body as it stood at the last pause, not as it is
// typed, so one wait serves both the guess and the switch back to auto.
export function useDraftLanguage(body: Ref<string>, languages: ComposeLanguages): DraftLanguage {
  const language = ref(AUTO)
  const settled = ref('')
  const resolved = computed(() =>
    languages.resolve(language.value, languages.detect(settled.value))
  )
  const idle: { timer: ReturnType<typeof setTimeout> | null } = { timer: null }
  const stop = (): void => {
    if (idle.timer !== null) clearTimeout(idle.timer)
    idle.timer = null
  }
  watch(body, (text) => {
    stop()
    idle.timer = setTimeout(() => {
      settled.value = text
    }, DETECT_IDLE_MS)
  })
  return {
    language,
    resolved,
    stop,
    reset: (chosen): void => {
      stop()
      language.value = chosen === undefined || chosen === '' ? AUTO : chosen
      settled.value = body.value
    }
  }
}
