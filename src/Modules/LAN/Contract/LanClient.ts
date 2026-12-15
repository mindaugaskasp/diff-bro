import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { addPeerChannel } from './AddPeerChannel'
import type { cancelPairingChannel } from './CancelPairingChannel'
import type { confirmPairingChannel } from './ConfirmPairingChannel'
import type { declineOfferChannel } from './DeclineOfferChannel'
import type { openOfferChannel } from './OpenOfferChannel'
import type { pastePairingCodeChannel } from './PastePairingCodeChannel'
import type { sharingStateChannel } from './SharingStateChannel'
import type { silenceSharingChannel } from './SilenceSharingChannel'
import type { stopSharingWithChannel } from './StopSharingWithChannel'
import type { submitPairingCodeChannel } from './SubmitPairingCodeChannel'
import type { updateSharingChannel } from './UpdateSharingChannel'
import type { waitingOffersChannel } from './WaitingOffersChannel'

// The module's own channels as its renderer calls them. Sending is Sharing's
// to call, so it is not among them.
export type LanClient = ChannelApi<
  readonly [
    typeof sharingStateChannel,
    typeof updateSharingChannel,
    typeof silenceSharingChannel,
    typeof addPeerChannel,
    typeof submitPairingCodeChannel,
    typeof cancelPairingChannel,
    typeof confirmPairingChannel,
    typeof pastePairingCodeChannel,
    typeof waitingOffersChannel,
    typeof openOfferChannel,
    typeof declineOfferChannel,
    typeof stopSharingWithChannel
  ]
>
