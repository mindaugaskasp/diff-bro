// Interfaces that predate the guard and have not moved yet, as file#Name. A new
// one fails, and so does a listed one that is gone: delete its key, never add one.
// Sharing/Renderer and ImageExport/Renderer wait on a split: both sit at the
// 40-file cap, and a file each would take them past it.
export const KNOWN_STRAY_INTERFACES: readonly string[] = [
  'src/App/RendererProcess/Editor/MonacoInput.ts#InputWiring',
  'src/Modules/ImageExport/Renderer/ImageExportStore.ts#Taken',
  'src/Modules/ImageExport/Renderer/ImageExportStore.ts#Picture',
  'src/Modules/ImageExport/Renderer/ImageExportStore.ts#ImageExportState',
  'src/Modules/ImageExport/Renderer/ImageExportStore.ts#ImageExportActions',
  'src/Modules/ImageExport/Renderer/Scroller.ts#Pane',
  'src/Modules/ImageExport/Renderer/takePicture.ts#Sitting',
  'src/Modules/LAN/Domain/Offer/Offer.ts#Opened',
  'src/Modules/Sharing/Renderer/Nearby.ts#NearbyPeer',
  'src/Modules/Sharing/Renderer/SharingStore.ts#SharingStorePorts',
  'src/Modules/Sharing/Renderer/SharingStore.ts#KeyActions',
  'src/Modules/Sharing/Renderer/StorePorts.ts#SharingVault',
  'src/Modules/Sharing/Renderer/StorePorts.ts#SharingMail',
  'src/Modules/Sharing/Renderer/StorePorts.ts#SharingNetwork',
  'src/Modules/Sharing/Renderer/StorePorts.ts#SharingDesk',
  'src/Shared/Ipc/defineChannel.ts#Channel'
]
