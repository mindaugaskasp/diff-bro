// The bare name is on purpose: it is how the legacy code imports it.
import { homedir as bareHome } from 'os'
import { homedir as prefixedHome } from 'node:os'

// The home folder as code that imports it by name sees it, under both names a
// source file may use. The guard asks through these, never through the object
// it faked, so it cannot pass while the code under test still sees the real one.
export function seenHomes(): string[] {
  return [bareHome(), prefixedHome()]
}
