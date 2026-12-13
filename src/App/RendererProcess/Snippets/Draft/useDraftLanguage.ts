import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { detectSnippetLanguage } from '../detectSnippetLanguage'

// 'auto' defers to what the content looks like; anything else is the
// person's pick. Jira is never guessed.
export function useDraftLanguage(
  initial: string,
  content: Readonly<Ref<string>>
): {
  chosenLanguage: Ref<string>
  language: ComputedRef<string>
  isMermaid: ComputedRef<boolean>
  isJira: ComputedRef<boolean>
  isMarkdown: ComputedRef<boolean>
} {
  const chosenLanguage = ref(initial)
  const language = computed(() =>
    chosenLanguage.value === 'auto' ? detectSnippetLanguage(content.value) : chosenLanguage.value
  )
  return {
    chosenLanguage,
    language,
    isMermaid: computed(() => language.value === 'mermaid'),
    isJira: computed(() => language.value === 'jira'),
    isMarkdown: computed(() => language.value === 'markdown')
  }
}
