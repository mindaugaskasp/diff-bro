import type { Language } from '../Language/Language'
import type { LineScan } from './LineScan'

export interface Lines {
  readonly language: Language
  readonly scans: readonly LineScan[]
}
