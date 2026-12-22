import type { Route } from '../../Shared/Ipc/route'
import { AppConnectService } from './Application/AppConnectService'
import { ConnectionService } from './Application/ConnectionService'
import { LibraryService } from './Application/LibraryService'
import { McpSessionService } from './Application/McpSessionService'
import type { Differ } from './Application/Ports/Differ'
import type { Inbox } from './Application/Ports/Inbox'
import type { Library } from './Application/Ports/Library'
import { ResourceService } from './Application/ResourceService'
import { serverHandlers } from './Application/serverHandlers'
import { toolRunners } from './Application/toolRunners'
import { ToolService } from './Application/ToolService'
import { claudeSetup } from './Domain/Setup/claudeSetup'
import type { Setup } from './Domain/Setup/Setup'
import { toolDefinitions } from './Domain/Protocol/toolDefinitions'
import type { Vocabulary } from './Domain/Input/Vocabulary'
import { ClaudeAppsGateway } from './Infrastructure/ClaudeAppsGateway'
import { ClaudeFilesGateway } from './Infrastructure/ClaudeFilesGateway'
import { claudePathsOf } from './Infrastructure/claudePathsOf'
import { claudeRoutes } from './Infrastructure/claudeRoutes'
import { type NativeQuestion, connectQuestion } from './Infrastructure/connectQuestion'
import { inboxDirectoryOf } from './Infrastructure/inboxDirectoryOf'
import { signGrant } from './Infrastructure/signGrant'
import { verifyGrant } from './Infrastructure/verifyGrant'
import { type InboxWatch, watchInbox } from './Infrastructure/watchInbox'
import type { AppsHost } from './Infrastructure/AppsHost'

export type { Inbox } from './Application/Ports/Inbox'
export { MAX_MESSAGE_BYTES } from './Domain/Protocol/maxMessageBytes'
export { cappedLines } from './Infrastructure/cappedLines'
export { forwardLaunches } from './Infrastructure/forwardLaunches'
export { inboxDirectoryOf } from './Infrastructure/inboxDirectoryOf'

const SEAL = { sign: signGrant, verify: verifyGrant }

interface Shared {
  // The profile folder, asked each time.
  readonly profile: () => string
  readonly inbox: Inbox
}

export interface ClaudePorts extends Shared, AppsHost {
  readonly translate: (key: string, named?: Readonly<Record<string, string>>) => string
  // The vault key, or null when it cannot be read.
  readonly vaultKey: () => Promise<Uint8Array | null>
  readonly native: NativeQuestion
  // How this copy of the app is started: its binary, and its directory when unpackaged.
  readonly launch: () => { exePath: string; appPath: string | null }
  // Tells every open window the inbox changed.
  readonly announceInbox: () => void
  readonly watchFolder: InboxWatch['watchFolder']
}

// The connection inside the app: Settings, the inbox, and the Claude apps.
export function startClaude(ports: ClaudePorts): { routes: Route[] } {
  const files = new ClaudeFilesGateway(() => claudePathsOf(ports.profile()))
  const setup = (): Setup => claudeSetup(ports.launch())
  const connection = new ConnectionService({
    vaultKey: ports.vaultKey,
    seal: SEAL,
    files,
    inbox: ports.inbox,
    setup,
    now: Date.now
  })
  const apps = new AppConnectService({
    apps: new ClaudeAppsGateway(ports),
    setup,
    isConfirmed: connectQuestion(ports.native, ports.translate)
  })
  watchInbox(inboxDirectoryOf(ports.profile()), {
    watchFolder: ports.watchFolder,
    announce: ports.announceInbox
  })
  return { routes: claudeRoutes(connection, apps) }
}

export interface ServerPorts extends Shared {
  // The vault key, or null while the app has not made one.
  readonly key: () => Uint8Array | null
  readonly library: Library
  readonly differ: Differ
  readonly vocabulary: Vocabulary
  readonly version: string
  readonly now: () => number
}

// The server a Claude app starts: one session over stdio. It opens no socket,
// never writes the library, and shares nothing until a signed grant says so.
export function mcpSession(ports: ServerPorts): McpSessionService {
  const library = new LibraryService(ports.library)
  const deps = { library, differ: ports.differ, vocabulary: ports.vocabulary }
  const handlers = serverHandlers({
    key: ports.key,
    now: ports.now,
    seal: SEAL,
    files: new ClaudeFilesGateway(() => claudePathsOf(ports.profile())),
    inbox: ports.inbox,
    tools: new ToolService(toolDefinitions(ports.vocabulary.languages), toolRunners(deps)),
    resources: new ResourceService(library, ports.differ)
  })
  return new McpSessionService(handlers, { name: 'diffbro', version: ports.version })
}
