import { sentenceCaseName } from '../../Domain/Name/sentenceCaseName'
import { untitledName } from '../../Domain/Name/untitledName'

// The one seam every save runs through, so sentence-casing here covers
// creating, editing, importing and restoring alike.
export function cleanName(name: string | null | undefined, fallback?: string): string {
  const typed = (name ?? '').trim()
  return sentenceCaseName(typed === '' ? (fallback ?? untitledName()) : typed)
}
