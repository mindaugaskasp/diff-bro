import type { Ref } from 'vue'
import type { ChangeStepRequest } from '../../../Shared/Ports/ChangeStepRequest'

// What the grid viewer reaches outside the module.
export interface GridViewerDesk {
  // The two grids compared, as the comparison holds them.
  readonly grids: () => { readonly left: readonly unknown[]; readonly right: readonly unknown[] }
  // The zoom every comparison is drawn at.
  readonly zoom: () => number
  // Offers the box the grids scroll in to whoever takes a picture of it.
  readonly captureRegion: (box: Ref<Element | null>) => void
  // The step through the changes last asked for by a command.
  readonly stepRequest: () => ChangeStepRequest | null
  // The grid counts its own changes, so the toolbar's line counts go.
  readonly clearLineStats: () => void
  // Hands over the finished register of changes to be written out.
  readonly exportRegister: (register: { count: number; text: string }) => Promise<void>
}
