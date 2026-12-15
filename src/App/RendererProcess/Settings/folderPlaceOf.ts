import type { FolderPlace } from '../../../Modules/Settings/renderer'
import { fieldOf } from '../WindowApi/fieldOf'

// Main's answer of where a folder is, or null where it said nothing readable.
export function folderPlaceOf(answer: unknown): FolderPlace | null {
  const dir = fieldOf(answer, 'dir')
  const isDefault = fieldOf(answer, 'isDefault')
  return typeof dir === 'string' && typeof isDefault === 'boolean' ? { dir, isDefault } : null
}
