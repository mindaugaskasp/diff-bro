import type { PairingRequest } from './PairingRequest'
import type { PairingView } from './PairingView'

const CONFIRMING = new Set(['confirming', 'confirm'])

// The code is told to the holder's screen alone, and only while it is shown.
export function pairingViewOf(request: PairingRequest): PairingView {
  const { id, role, stage, peerFp, name, expiresAt } = request
  const isCodeShown = role === 'holder' && stage === 'show-code'
  return {
    id,
    role,
    stage,
    fp: peerFp,
    name,
    expiresAt,
    ...(isCodeShown ? { code: request.code } : {}),
    ...(CONFIRMING.has(stage) ? { confirm: request.confirm } : {})
  }
}
