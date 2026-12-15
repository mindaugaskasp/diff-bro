import type { FolderPlace } from './FolderPlace'

// The error log's folder. Main shows every picker and names every path.
export interface LogFolder {
  place: () => Promise<FolderPlace | null>
  // Kept where the person closed the picker.
  choose: () => Promise<'moved' | 'kept'>
  reset: () => Promise<void>
  reveal: () => void
  clear: () => Promise<void>
}
