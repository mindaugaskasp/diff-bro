import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { copyKeyChannel } from './CopyKeyChannel'
import type { destroyRetiredKeysChannel } from './DestroyRetiredKeysChannel'
import type { exportDiffChannel } from './ExportDiffChannel'
import type { exportKeyChannel } from './ExportKeyChannel'
import type { importDiffAtChannel } from './ImportDiffAtChannel'
import type { importDiffChannel } from './ImportDiffChannel'
import type { ownFingerprintChannel } from './OwnFingerprintChannel'
import type { ownKeyLabelChannel } from './OwnKeyLabelChannel'
import type { peekClipboardKeyChannel } from './PeekClipboardKeyChannel'
import type { pickKeyFileChannel } from './PickKeyFileChannel'
import type { readKeyFileChannel } from './ReadKeyFileChannel'
import type { removeTrustedChannel } from './RemoveTrustedChannel'
import type { renameTrustedChannel } from './RenameTrustedChannel'
import type { retiredKeyCountChannel } from './RetiredKeyCountChannel'
import type { rotateKeyChannel } from './RotateKeyChannel'
import type { trustedEmailChannel } from './TrustedEmailChannel'
import type { trustedKeysChannel } from './TrustedKeysChannel'
import type { trustKeyChannel } from './TrustKeyChannel'

// The module's channels as its window calls them. The three for the
// configuration archive are the Backup store's to call.
export type SharingClient = ChannelApi<
  readonly [
    typeof ownFingerprintChannel,
    typeof ownKeyLabelChannel,
    typeof exportKeyChannel,
    typeof copyKeyChannel,
    typeof rotateKeyChannel,
    typeof retiredKeyCountChannel,
    typeof destroyRetiredKeysChannel,
    typeof pickKeyFileChannel,
    typeof readKeyFileChannel,
    typeof peekClipboardKeyChannel,
    typeof trustKeyChannel,
    typeof trustedKeysChannel,
    typeof renameTrustedChannel,
    typeof trustedEmailChannel,
    typeof removeTrustedChannel,
    typeof exportDiffChannel,
    typeof importDiffChannel,
    typeof importDiffAtChannel
  ]
>
