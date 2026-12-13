import type { FolderPlace } from './FolderPlace'

// The data folder. Main shows every picker and names every path; moving it restarts the app.
export interface StorageFolder {
  place: () => Promise<FolderPlace | null>
  choose: () => Promise<void>
  reset: () => Promise<void>
  reveal: () => void
}
