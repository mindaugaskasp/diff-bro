import { GRANT_OFF } from '../Domain/Grant/grantOff'
import type { Asking } from './Asking'
import type { McpHandlers } from './McpHandlers'
import type { ClaudeFiles } from './Ports/ClaudeFiles'
import type { GrantSeal } from './Ports/GrantSeal'
import type { Inbox } from './Ports/Inbox'
import type { ResourceService } from './ResourceService'
import type { ToolService } from './ToolService'

export interface ServerDeps {
  // The vault key, or null while the app has not made one. Asked on every
  // request: a client may start the server before the app has run.
  readonly key: () => Uint8Array | null
  readonly now: () => number
  readonly seal: GrantSeal
  readonly files: ClaudeFiles
  readonly inbox: Inbox
  readonly tools: ToolService
  readonly resources: ResourceService
}

const NO_KEY = new Uint8Array(0)

// Who is asking, read afresh: the grant off without a key, and off unless the
// record on disk proves the app wrote it.
function askingOf({ key, now, seal, files, inbox }: ServerDeps): Asking {
  const held = key()
  const vaultKey = held ?? NO_KEY
  const moment = now()
  return {
    grant: held ? seal.verify(held, files.grantRecord()) : GRANT_OFF,
    key: vaultKey,
    now: moment,
    propose: (kind, body) => inbox.propose(vaultKey, { kind, body, now: moment })
  }
}

// The server behind a session: every call is logged by its tool and the name
// of what it touched, never by what it read.
export function serverHandlers(deps: ServerDeps): McpHandlers {
  const { files, tools, resources, now } = deps
  const toolCall: McpHandlers['toolCall'] = (name, args) => {
    const { answer, touched } = tools.call(name, args, askingOf(deps))
    files.logActivity({ when: now(), tool: name, touched })
    return answer
  }
  const resourceAt: McpHandlers['resourceAt'] = (uri) => {
    const { contents, touched } = resources.read(uri, askingOf(deps))
    files.logActivity({ when: now(), tool: 'read_resource', touched })
    return contents && { contents }
  }
  return {
    isEnabled: () => askingOf(deps).grant.isEnabled,
    tools: () => tools.toolsFor(askingOf(deps).grant),
    toolCall,
    resources: () => resources.resourcesFor(askingOf(deps)),
    resourceAt
  }
}
