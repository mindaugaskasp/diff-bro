import { shownPeers } from '../../Modules/LAN/index'

export const peerRows = (peers, trusted) =>
  shownPeers(peers, trusted).map(({ isTrusted, ...row }) => ({ ...row, trusted: isTrusted }))
