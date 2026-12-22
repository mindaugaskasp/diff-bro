import type { Language } from '../Language/Language'
import type { LanguageStatus } from './LanguageStatus'

export type RunnerStatus = Readonly<Record<Language, LanguageStatus>>
