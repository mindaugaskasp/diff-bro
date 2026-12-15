import { defineStore } from 'pinia'
import { exportActions } from './exportActions'
import type { ImageExportPorts } from './ImageExportPorts'
import type { ImageExportState, ImageExportStoreDefinition } from './ImageExportStore'
import { previewActions } from './previewActions'
import { shotActions } from './shotActions'
import { snippetActions } from './snippetActions'

// Pictures of the app's own drawing, of a saved comparison, of what is on
// screen or of a snippet: the view itself is photographed and not drawn
// again, so the theme and the highlighting are in the picture and cannot
// differ from what the person sees.
export function createImageExportStore(ports: ImageExportPorts): ImageExportStoreDefinition {
  return defineStore('imageExport', {
    state: (): ImageExportState => ({
      picture: null,
      snippetStage: null,
      isCapturing: false,
      isCapturingTail: false,
      isCopied: false
    }),
    actions: {
      ...shotActions(ports),
      ...exportActions(ports),
      ...snippetActions(ports),
      ...previewActions(ports)
    }
  })
}
