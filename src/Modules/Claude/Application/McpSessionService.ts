import { MAX_MESSAGE_BYTES } from '../Domain/Protocol/maxMessageBytes'
import { PROTOCOL_VERSIONS } from '../Domain/Protocol/protocolVersions'
import { RPC_CODES } from '../Domain/Protocol/rpcCodes'
import { RpcError } from '../Domain/Protocol/RpcError'
import { utf8Length } from '../../../Shared/Kernel/utf8Length'
import type { McpHandlers } from './McpHandlers'

type Fields = Readonly<Record<string, unknown>>
type Method = (params: Fields) => unknown

export interface Reply {
  readonly jsonrpc: '2.0'
  readonly id: unknown
  readonly ['result']?: unknown
  readonly error?: { readonly code: number; readonly message: string }
}

// The server, as it names itself to a client.
export interface Server {
  readonly name: string
  readonly version: string
}

// Methods that answer while the connection is off, so a client can say why.
const ALWAYS_OPEN = new Set(['initialize', 'ping'])

const failure = (id: unknown, code: number, message: string): Reply => ({
  jsonrpc: '2.0',
  id,
  error: { code, message }
})

function fieldsOf(found: unknown): Fields {
  return typeof found === 'object' && found !== null && !Array.isArray(found) ? { ...found } : {}
}

function isRequestId(id: unknown): boolean {
  return id === undefined || typeof id === 'string' || typeof id === 'number'
}

// A batch is an array, and is not taken.
function isRequest(message: unknown): message is Fields {
  if (Array.isArray(message)) return false
  const { jsonrpc, method, id } = fieldsOf(message)
  return jsonrpc === '2.0' && typeof method === 'string' && isRequestId(id)
}

function requiredText(given: unknown, name: string): string {
  if (typeof given === 'string' && given !== '') return given
  throw new RpcError(RPC_CODES.invalidParams, `${name} is required`)
}

function parsedOr(line: string): unknown {
  try {
    return JSON.parse(line)
  } catch {
    return undefined
  }
}

// The version the client asked for when it is one this server speaks, else the newest.
function agreement(params: Fields, server: Server): Fields {
  const asked = params['protocolVersion']
  const isKnown = typeof asked === 'string' && PROTOCOL_VERSIONS.includes(asked)
  return {
    protocolVersion: isKnown ? asked : PROTOCOL_VERSIONS[0],
    capabilities: { tools: {}, resources: {} },
    ['serverInfo']: server
  }
}

function resourceFrom(handlers: McpHandlers, uri: string): unknown {
  const found = handlers.resourceAt(uri)
  if (found === null) throw new RpcError(RPC_CODES.resourceNotFound, 'Resource not found')
  return found
}

const ping: Method = () => ({})

// A Map, not an object: a method named `constructor` must not be found.
function methodsOver(handlers: McpHandlers, server: Server): ReadonlyMap<string, Method> {
  const initialize: Method = (params) => agreement(params, server)
  const tools: Method = () => ({ tools: handlers.tools() })
  const toolCall: Method = (params) =>
    handlers.toolCall(requiredText(params['name'], 'name'), params['arguments'] ?? {})
  const resources: Method = () => ({ resources: handlers.resources() })
  const resource: Method = (params) => resourceFrom(handlers, requiredText(params['uri'], 'uri'))
  return new Map([
    ['initialize', initialize],
    ['ping', ping],
    ['tools/list', tools],
    ['tools/call', toolCall],
    ['resources/list', resources],
    ['resources/read', resource]
  ])
}

// One Claude client's session over stdio. Hand-rolled: the MCP SDK ships an
// HTTP stack and seventeen runtime dependencies.
export class McpSessionService {
  private readonly methods: ReadonlyMap<string, Method>

  public constructor(
    private readonly handlers: McpHandlers,
    server: Server
  ) {
    this.methods = methodsOver(handlers, server)
  }

  // One newline-delimited message in; the reply, or null when none is owed.
  public async answerLine(line: string): Promise<Reply | null> {
    if (line.trim() === '') return null
    if (utf8Length(line) > MAX_MESSAGE_BYTES) {
      return failure(null, RPC_CODES.invalidRequest, 'Message too large')
    }
    const message = parsedOr(line)
    if (message === undefined) return failure(null, RPC_CODES.parseError, 'Parse error')
    if (!isRequest(message)) return failure(null, RPC_CODES.invalidRequest, 'Invalid request')
    return this.answer(message)
  }

  // A notification carries no id and is owed nothing, even when it fails.
  private async answer(message: Fields): Promise<Reply | null> {
    const { id } = message
    try {
      const outcome = await this.outcomeOf(message)
      return id === undefined ? null : { jsonrpc: '2.0', id, ['result']: outcome }
    } catch (fault) {
      if (id === undefined) return null
      if (fault instanceof RpcError) return failure(id, fault.rpcCode, fault.message)
      // What went wrong inside stays inside.
      return failure(id, RPC_CODES.internalError, 'Internal error')
    }
  }

  private outcomeOf(message: Fields): unknown {
    const name = String(message['method'])
    const method = this.methods.get(name)
    if (!method) throw new RpcError(RPC_CODES.methodNotFound, 'Method not found')
    if (!ALWAYS_OPEN.has(name) && !this.handlers.isEnabled()) {
      const reason = 'The Claude connection is turned off in DiffBro Settings'
      throw new RpcError(RPC_CODES.connectionOff, reason)
    }
    return method(fieldsOf(message['params']))
  }
}
