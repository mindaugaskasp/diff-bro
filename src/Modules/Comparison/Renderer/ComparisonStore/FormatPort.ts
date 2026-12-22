import type { FormatHint } from '../../Domain/FormatHint/FormatHint'
import type { LoadedSide } from './LoadedSide'

export interface FormatPort {
  hintOf: (file: LoadedSide | null, dismissed: unknown) => FormatHint | null
  pretty: (kind: FormatHint['kind'], text: string) => string
}
