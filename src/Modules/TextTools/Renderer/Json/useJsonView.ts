import { type ComputedRef, type Ref, computed, ref } from 'vue'
import { t } from '../../../../Shared/Ui/Locale/t'

type JsonView = 'text' | 'tree'

export interface JsonViewChoice {
  readonly view: Ref<JsonView>
  readonly views: ComputedRef<{ id: JsonView; label: string }[]>
  readonly isTreeShown: ComputedRef<boolean>
}

export function useJsonView(hasTree: () => boolean): JsonViewChoice {
  const view = ref<JsonView>('text')
  const views = computed<{ id: JsonView; label: string }[]>(() => [
    { id: 'text', label: t('toolJson.text') },
    { id: 'tree', label: t('toolJson.tree') }
  ])
  const isTreeShown = computed(() => view.value === 'tree' && hasTree())
  return { view, views, isTreeShown }
}
