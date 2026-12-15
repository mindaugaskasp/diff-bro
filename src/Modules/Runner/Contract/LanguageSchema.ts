import { z } from '../../../Shared/Kernel/z'
import { RUNNABLE_LANGUAGES } from '../Domain/Language/runnableLanguages'

// A language the app can run. Any other is refused before a handler sees it.
export const LanguageSchema = z.enum(RUNNABLE_LANGUAGES)
