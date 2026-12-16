import type { ModuleApi } from '../composePreload'

type ImageApi = Pick<
  ModuleApi,
  | 'captureImage'
  | 'appendImageSlice'
  | 'stitchImage'
  | 'copyImage'
  | 'saveImage'
  | 'forgetImage'
  | 'freezeView'
  | 'thawView'
  | 'sendToPeers'
  | 'openLink'
  | 'openClaudeLink'
>

// A diff's picture, which stays in main: the window sends a rect and is
// handed a preview. Sending to people on the local network, and a link main
// fences and confirms before the OS opens it.
export function imageApi(modules: ModuleApi): ImageApi {
  return {
    captureImage: modules.captureImage,
    appendImageSlice: modules.appendImageSlice,
    stitchImage: modules.stitchImage,
    copyImage: modules.copyImage,
    saveImage: modules.saveImage,
    forgetImage: modules.forgetImage,
    freezeView: modules.freezeView,
    thawView: modules.thawView,
    sendToPeers: modules.sendToPeers,
    openLink: modules.openLink,
    openClaudeLink: modules.openClaudeLink
  }
}
