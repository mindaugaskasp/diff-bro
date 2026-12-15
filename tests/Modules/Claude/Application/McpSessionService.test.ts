import { describe, expect, it } from 'vitest'
import type { McpHandlers } from '../../../../src/Modules/Claude/Application/McpHandlers'
import { McpSessionService } from '../../../../src/Modules/Claude/Application/McpSessionService'

function handlers(changes: Partial<McpHandlers> = {}): McpHandlers {
  return {
    isEnabled: () => true,
    tools: () => ['a tool'],
    toolCall: (name, args) => ({ name, args }),
    resources: () => ['a resource'],
    resourceAt: (uri) => (uri === 'diffbro://snippet/s1' ? { contents: [] } : null),
    ...changes
  }
}

const SERVER = { name: 'diffbro', version: '9.9.9' }
const session = (changes?: Partial<McpHandlers>): McpSessionService =>
  new McpSessionService(handlers(changes), SERVER)
const line = (method: unknown, params?: unknown, id: unknown = 1): string =>
  JSON.stringify({ jsonrpc: '2.0', id, method, params })

describe('McpSessionService', () => {
  it('owes no reply to a blank line or to a notification, even one that fails', async () => {
    expect(await session().answerLine('  ')).toBeNull()
    expect(await session().answerLine('{"jsonrpc":"2.0","method":"ping"}')).toBeNull()
    expect(await session().answerLine('{"jsonrpc":"2.0","method":"nope"}')).toBeNull()
  })

  it.each([
    ['{ nope', -32_700, 'Parse error'],
    ['[]', -32_600, 'Invalid request'],
    ['7', -32_600, 'Invalid request'],
    ['null', -32_600, 'Invalid request'],
    ['{"jsonrpc":"1.0","id":1,"method":"ping"}', -32_600, 'Invalid request'],
    ['{"jsonrpc":"2.0","id":1,"method":7}', -32_600, 'Invalid request'],
    ['{"jsonrpc":"2.0","id":{},"method":"ping"}', -32_600, 'Invalid request'],
    [`{"pad":"${'x'.repeat(2 * 1024 * 1024)}"}`, -32_600, 'Message too large']
  ])('refuses %.40s', async (text, code, message) => {
    expect(await session().answerLine(text)).toEqual({
      jsonrpc: '2.0',
      id: null,
      error: { code, message }
    })
  })

  it.each([['nope'], ['constructor'], ['toString'], ['__proto__'], ['hasOwnProperty']])(
    'does not find a method named %s',
    async (method) => {
      expect(await session().answerLine(line(method))).toEqual({
        jsonrpc: '2.0',
        id: 1,
        error: { code: -32_601, message: 'Method not found' }
      })
    }
  )

  it('agrees on the version asked for when it speaks it, else the newest', async () => {
    const known = await session().answerLine(line('initialize', { protocolVersion: '2024-11-05' }))
    expect(known?.result).toEqual({
      protocolVersion: '2024-11-05',
      capabilities: { tools: {}, resources: {} },
      serverInfo: SERVER
    })
    const unknown = await session().answerLine(
      line('initialize', { protocolVersion: '1999-01-01' })
    )
    expect(unknown?.result).toMatchObject({ protocolVersion: '2025-06-18' })
  })

  it('answers only initialize and ping while the connection is off', async () => {
    const off = session({ isEnabled: () => false })
    expect(await off.answerLine(line('ping', undefined, 'p'))).toEqual({
      jsonrpc: '2.0',
      id: 'p',
      result: {}
    })
    expect((await off.answerLine(line('initialize')))?.error).toBeUndefined()
    for (const method of ['tools/list', 'tools/call', 'resources/list', 'resources/read']) {
      expect((await off.answerLine(line(method, { name: 'x', uri: 'y' })))?.error).toEqual({
        code: -32_001,
        message: 'The Claude connection is turned off in DiffBro Settings'
      })
    }
  })

  it('passes a call on with its arguments, or none', async () => {
    const open = session()
    expect((await open.answerLine(line('tools/list')))?.result).toEqual({ tools: ['a tool'] })
    expect((await open.answerLine(line('resources/list')))?.result).toEqual({
      resources: ['a resource']
    })
    expect(
      (await open.answerLine(line('tools/call', { name: 'x', arguments: { id: 1 } })))?.result
    ).toEqual({
      name: 'x',
      args: { id: 1 }
    })
    expect((await open.answerLine(line('tools/call', { name: 'x' })))?.result).toEqual({
      name: 'x',
      args: {}
    })
  })

  it.each([
    ['tools/call', {}, 'name is required'],
    ['tools/call', { name: '' }, 'name is required'],
    ['tools/call', [], 'name is required'],
    ['resources/read', { uri: 7 }, 'uri is required']
  ])('refuses %s with %j', async (method, params, message) => {
    expect((await session().answerLine(line(method, params)))?.error).toEqual({
      code: -32_602,
      message
    })
  })

  it('says when a resource is not there', async () => {
    const open = session()
    expect(
      (await open.answerLine(line('resources/read', { uri: 'diffbro://snippet/s1' })))?.result
    ).toEqual({
      contents: []
    })
    expect(
      (await open.answerLine(line('resources/read', { uri: 'diffbro://snippet/no' })))?.error
    ).toEqual({
      code: -32_002,
      message: 'Resource not found'
    })
  })

  // What went wrong inside stays inside.
  it('keeps a fault of its own to itself', async () => {
    const broken = session({
      tools: () => {
        throw new Error('/Users/someone/secret path')
      }
    })
    expect(await broken.answerLine(line('tools/list'))).toEqual({
      jsonrpc: '2.0',
      id: 1,
      error: { code: -32_603, message: 'Internal error' }
    })
  })
})
