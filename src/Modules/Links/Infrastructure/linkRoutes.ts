import { type Route, route } from '../../../Shared/Ipc/route'
import { openClaudeLinkChannel } from '../Contract/OpenClaudeLinkChannel'
import { openLinkChannel } from '../Contract/OpenLinkChannel'
import { isClaudeUrl } from '../Application/isClaudeUrl'
import { isSafeExternalUrl } from '../Application/isSafeExternalUrl'
import type { LinkPorts } from '../Application/LinkPorts'
import { openConfirmed } from '../Application/openConfirmed'

// Opening a stored link is the one way a snippet reaches outside the
// sandbox. A claude.ai link answers to the strict allowlist; a URL
// snippet's link, saved here by its owner and never shared, to the http(s)
// scheme. There is no open-any-URL route.
export function linkRoutes(ports: LinkPorts): Route[] {
  return [
    route(openClaudeLinkChannel, async (url, caller) =>
      openConfirmed(ports, caller, url, {
        isAllowed: isClaudeUrl,
        messageKey: 'dialog.openClaudeLink',
        detail: (shown) => shown
      })
    ),
    route(openLinkChannel, async (url, caller) =>
      openConfirmed(ports, caller, url, {
        isAllowed: isSafeExternalUrl,
        messageKey: 'dialog.openLink',
        detail: (shown) => ports.translate('dialog.linkLeavesApp', { url: shown })
      })
    )
  ]
}
