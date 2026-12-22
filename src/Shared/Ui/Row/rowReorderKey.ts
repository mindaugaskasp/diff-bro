import type { InjectionKey } from 'vue'
import type { RowReorderPart } from './RowReorderPart'

export const ROW_REORDER_KEY: InjectionKey<RowReorderPart> = Symbol('rowReorder')
