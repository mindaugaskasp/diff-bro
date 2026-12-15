import { randomBytes } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { request } from './client'
import {
  type Profile,
  SCOPES,
  closeProfile,
  keepGrant,
  openProfile,
  sessionOver,
  snippetEntry
} from './subject'

const KEY = randomBytes(32)
const PARSE_ERROR = -32_700
const INVALID_REQUEST = -32_600
const METHOD_NOT_FOUND = -32_601
const INVALID_PARAMS = -32_602
const INTERNAL_ERROR = -32_603
const RESOURCE_NOT_FOUND = -32_002

let profile: Profile

beforeEach(() => {
  profile = openProfile(KEY)
  profile.snippetsText = JSON.stringify({ entries: [snippetEntry(KEY, 'one')] })
  keepGrant(profile, {
    isEnabled: true,
    scopes: Object.fromEntries(SCOPES.map((scope) => [scope, true]))
  })
})

afterEach(() => {
  closeProfile(profile)
})

describe('a message that is not a request', () => {
  it('gets no reply when it is blank', async () => {
    const session = sessionOver(profile)
    expect(await session.send('')).toBeNull()
    expect(await session.send('  \t ')).toBeNull()
  })

  it('is a parse error when it is not JSON', async () => {
    expect(await sessionOver(profile).send('{ nope')).toEqual({
      jsonrpc: '2.0',
      id: null,
      error: { code: PARSE_ERROR, message: 'Parse error' }
    })
  })

  // Refused by its size, before anything parses it.
  it('is refused past two mebibytes, parsed or not', async () => {
    const session = sessionOver(profile)
    const padding = 'x'.repeat(2 * 1024 * 1024)
    expect(
      await session.send(`{"jsonrpc":"2.0","id":1,"method":"ping","pad":"${padding}"}`)
    ).toEqual({
      jsonrpc: '2.0',
      id: null,
      error: { code: INVALID_REQUEST, message: 'Message too large' }
    })
    expect(await session.send(`${padding}x`)).toMatchObject({ error: { code: INVALID_REQUEST } })
    expect(await session.send(padding)).toMatchObject({ error: { code: PARSE_ERROR } })
  })

  it.each([
    ['a batch', [{ jsonrpc: '2.0', id: 1, method: 'ping' }]],
    ['another version', { jsonrpc: '1.0', id: 1, method: 'ping' }],
    ['no version', { id: 1, method: 'ping' }],
    ['no method', { jsonrpc: '2.0', id: 1 }],
    ['a method that is not text', { jsonrpc: '2.0', id: 1, method: 7 }],
    ['an object for an id', { jsonrpc: '2.0', id: {}, method: 'ping' }],
    ['null for an id', { jsonrpc: '2.0', id: null, method: 'ping' }],
    ['null', null],
    ['a number', 42],
    ['text', 'ping']
  ])('is an invalid request when it is %s', async (_name, message) => {
    expect(await sessionOver(profile).send(JSON.stringify(message))).toEqual({
      jsonrpc: '2.0',
      id: null,
      error: { code: INVALID_REQUEST, message: 'Invalid request' }
    })
  })
})

describe('a request', () => {
  it('is answered under the id it came with, text or number', async () => {
    const session = sessionOver(profile)
    expect(await session.send({ jsonrpc: '2.0', id: 'a-1', method: 'ping' })).toEqual({
      jsonrpc: '2.0',
      id: 'a-1',
      result: {}
    })
    expect(await session.send({ jsonrpc: '2.0', id: 0, method: 'ping' })).toMatchObject({ id: 0 })
  })

  // A notification is owed nothing, even when it fails.
  it('gets no reply when it carries no id, whatever it asked', async () => {
    const session = sessionOver(profile)
    expect(await session.send({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull()
    expect(await session.send({ jsonrpc: '2.0', method: 'ping' })).toBeNull()
    expect(await session.send({ jsonrpc: '2.0', method: 'tools/call' })).toBeNull()
  })

  it('agrees on the version the client asked for, or offers its newest', async () => {
    const session = sessionOver(profile)
    for (const version of ['2025-06-18', '2025-03-26', '2024-11-05']) {
      const reply = await request(session, 'initialize', { protocolVersion: version })
      expect(reply.result).toEqual({
        protocolVersion: version,
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'diffbro', version: '1.2.3' }
      })
    }
    for (const params of [
      { protocolVersion: '1999-01-01' },
      {},
      undefined,
      { protocolVersion: 7 }
    ]) {
      expect((await request(session, 'initialize', params)).result).toMatchObject({
        protocolVersion: '2025-06-18'
      })
    }
  })

  it.each([
    ['tools/delete'],
    ['resources/write'],
    ['notifications/initialized'],
    [''],
    ['constructor'],
    ['toString'],
    ['__proto__'],
    ['hasOwnProperty']
  ])('is refused for a method the server does not have: %j', async (method) => {
    expect(await request(sessionOver(profile), method, { echoed: 'back' })).toMatchObject({
      error: { code: METHOD_NOT_FOUND, message: 'Method not found' }
    })
  })

  it.each([
    ['tools/call', {}, 'name is required'],
    ['tools/call', { name: '' }, 'name is required'],
    ['tools/call', { name: 7 }, 'name is required'],
    ['tools/call', undefined, 'name is required'],
    ['resources/read', {}, 'uri is required'],
    ['resources/read', { uri: ['diffbro://snippet/one'] }, 'uri is required']
  ])('is refused when %s comes with %j', async (method, params, message) => {
    expect((await request(sessionOver(profile), method, params)).error).toEqual({
      code: INVALID_PARAMS,
      message
    })
  })

  it.each([
    ['diffbro://snippet/missing'],
    ['diffbro://diff/one'],
    ['diffbro://snippet/'],
    ['diffbro://snippet/one/extra'],
    ['diffbro://snippet/one?x=1'],
    ['diffbro://vault/one'],
    ['file:///etc/passwd'],
    [`diffbro://snippet/${'x'.repeat(101)}`]
  ])('answers resource-not-found for %s', async (uri) => {
    expect((await request(sessionOver(profile), 'resources/read', { uri })).error).toEqual({
      code: RESOURCE_NOT_FOUND,
      message: 'Resource not found'
    })
  })

  it('reads a resource it does have', async () => {
    const reply = await request(sessionOver(profile), 'resources/read', {
      uri: 'diffbro://snippet/one'
    })
    expect(reply.result).toEqual({ contents: [{ uri: 'diffbro://snippet/one', text: 'body one' }] })
  })

  // What went wrong inside stays inside.
  it('answers a fault of its own as an internal error, without a word of it', async () => {
    const reply = await request(sessionOver(profile), 'resources/read', {
      uri: 'diffbro://snippet/%E0%A4%A'
    })
    expect(reply.error).toEqual({ code: INTERNAL_ERROR, message: 'Internal error' })
  })
})
