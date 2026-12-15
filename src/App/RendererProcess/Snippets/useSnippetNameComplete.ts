import { type Ref, computed } from 'vue'
import { indexableNames, useNameComplete } from '../../../Modules/Cli/renderer'
import { useSnippetStore } from './useSnippetStore'

// The store's names, kept apart so useNameComplete stays free of Pinia.
export function useSnippetNameComplete(
  name: Ref<string>,
  isReadOnly?: Readonly<Ref<boolean>>
): ReturnType<typeof useNameComplete> {
  const snippets = useSnippetStore()
  const names = computed(() => indexableNames(snippets.entries))
  return useNameComplete({ name, names, isReadOnly })
}
