import { basename, resolve, sep } from 'node:path'
import type { PathRules } from '../Application/Ports/PathRules'

// Paths by their resolved spelling. Nothing under the profile folder is
// ever served: the keys and the stores live there.
export function pathRules(profileFolder: () => string): PathRules {
  return {
    canonical: (path) => resolve(path),
    nameOf: (path) => basename(path),
    isInProfile: (path): boolean => {
      const [file, folder] = [resolve(path), resolve(profileFolder())]
      return file === folder || file.startsWith(folder + sep)
    }
  }
}
