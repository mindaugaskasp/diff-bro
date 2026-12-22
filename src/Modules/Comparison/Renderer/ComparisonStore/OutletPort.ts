import type { Exported } from './Exported'
import type { Left } from './Left'

// What leaves the app, through main. A copied file answers with the name
// it left under, or null.
export interface OutletPort {
  copyText: (text: string) => Promise<Left>
  copyFile: (name: string, content: string) => Promise<string | null>
  exportText: (asked: { text: string; format: string; name: string }) => Promise<Exported>
  patchFileName: (leftName: string) => string
}
