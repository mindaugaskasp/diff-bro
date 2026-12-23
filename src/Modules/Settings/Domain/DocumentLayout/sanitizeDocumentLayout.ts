import type { DocumentLayout } from './DocumentLayout'
import { DOCUMENT_LAYOUTS } from './documentLayouts'

export function sanitizeDocumentLayout(stated: unknown): DocumentLayout {
  return DOCUMENT_LAYOUTS.find((layout) => layout === stated) ?? 'page'
}
