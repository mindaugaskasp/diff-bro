import type { RowHandler } from './RowHandler'

export interface RowHandlers {
  readonly dragover?: RowHandler
  readonly drop?: RowHandler
  readonly dragend?: () => void
}
