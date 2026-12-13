import {
  type OpenedDraft,
  type OpenedFile,
  openedFileDraft as draftOf
} from '../../../Modules/Comparison/renderer'
import { EXPLICIT_LANGUAGES } from '../../../Modules/Snippets/renderer'

// The unsaved snippet a file opened on its own becomes, with the languages
// the snippet picker offers.
export const openedFileDraft = (file: OpenedFile): OpenedDraft => draftOf(file, EXPLICIT_LANGUAGES)
