import {
  type SharingClient,
  type SharingNetwork,
  createSharingStore
} from '../../../Modules/Sharing/renderer'
import { sharingDesk } from './sharingDesk'
import { sharingMail } from './sharingMail'
import { sharingVault } from './sharingVault'

const client: SharingClient = {
  ownFingerprint: (request) => window.api.ownFingerprint(request),
  ownKeyLabel: (request) => window.api.ownKeyLabel(request),
  exportKey: (request) => window.api.exportKey(request),
  copyKey: (request) => window.api.copyKey(request),
  rotateKey: (request) => window.api.rotateKey(request),
  retiredKeyCount: (request) => window.api.retiredKeyCount(request),
  destroyRetiredKeys: (request) => window.api.destroyRetiredKeys(request),
  pickKeyFile: (request) => window.api.pickKeyFile(request),
  readKeyFile: (request) => window.api.readKeyFile(request),
  peekClipboardKey: (request) => window.api.peekClipboardKey(request),
  trustKey: (request) => window.api.trustKey(request),
  trustedKeys: (request) => window.api.trustedKeys(request),
  renameTrusted: (request) => window.api.renameTrusted(request),
  keepTrustedEmail: (request) => window.api.keepTrustedEmail(request),
  removeTrusted: (request) => window.api.removeTrusted(request),
  exportDiff: (request) => window.api.exportDiff(request),
  importDiff: (request) => window.api.importDiff(request),
  importDiffAt: (request) => window.api.importDiffAt(request)
}

// Sending over the local network is the LAN module's channel.
const network: SharingNetwork = { send: (sending) => window.api.sendToPeers(sending) }

export const useShareStore = createSharingStore({
  client,
  vault: sharingVault,
  mail: sharingMail,
  network,
  desk: sharingDesk
})
