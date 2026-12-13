import type { StorageFolder } from '../../../Modules/Settings/renderer'
import { folderPlaceOf } from '../Settings/folderPlaceOf'
import { useStorageFolderMove } from './useStorageFolderMove'

export const storageFolder: StorageFolder = {
  place: async () => folderPlaceOf(await window.api.dataDirGet()),
  choose: async () => useStorageFolderMove().choose(),
  reset: async () => useStorageFolderMove().reset(),
  reveal: () => {
    void window.api.dataDirReveal()
  }
}
