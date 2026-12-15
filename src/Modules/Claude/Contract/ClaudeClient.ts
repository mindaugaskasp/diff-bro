import type { ChannelApi } from '../../../Shared/Ipc/channelApi'
import type { claudeActivityChannel } from './ClaudeActivityChannel'
import type { claudeAppsChannel } from './ClaudeAppsChannel'
import type { claudeConnectionChannel } from './ClaudeConnectionChannel'
import type { clearClaudeActivityChannel } from './ClearClaudeActivityChannel'
import type { connectClaudeAppChannel } from './ConnectClaudeAppChannel'
import type { inboxDiscardChannel } from './InboxDiscardChannel'
import type { inboxListChannel } from './InboxListChannel'
import type { inboxReadChannel } from './InboxReadChannel'
import type { setClaudeConnectionChannel } from './SetClaudeConnectionChannel'

// The module's own channels as its renderer calls them.
export type ClaudeClient = ChannelApi<
  readonly [
    typeof claudeConnectionChannel,
    typeof setClaudeConnectionChannel,
    typeof claudeActivityChannel,
    typeof clearClaudeActivityChannel,
    typeof claudeAppsChannel,
    typeof connectClaudeAppChannel,
    typeof inboxListChannel,
    typeof inboxReadChannel,
    typeof inboxDiscardChannel
  ]
>
