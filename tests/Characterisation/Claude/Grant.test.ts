import { randomBytes } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { call, request, toolNames } from './client'
import {
  type Grant,
  type Profile,
  SCOPES,
  SNIPPET_LANGUAGES,
  closeProfile,
  grantRecordOf,
  keepGrant,
  keepGrantRecord,
  openProfile,
  sessionOver,
  signedGrant,
  verifiedGrant
} from './subject'

const KEY = randomBytes(32)
const CONNECTION_OFF = -32_001
const allScopes = (isOn: boolean): Record<string, boolean> =>
  Object.fromEntries(SCOPES.map((scope) => [scope, isOn]))
const ALL_ON: Grant = { isEnabled: true, scopes: allScopes(true) }
const OFF: Grant = { isEnabled: false, scopes: allScopes(false) }
const only = (...scopes: string[]): Grant => ({
  isEnabled: true,
  scopes: { ...allScopes(false), ...Object.fromEntries(scopes.map((scope) => [scope, true])) }
})

let profile: Profile

beforeEach(() => {
  profile = openProfile(KEY)
})

afterEach(() => {
  closeProfile(profile)
})

describe('the grant, signed under the vault key', () => {
  it('names five things Claude may be allowed, and no more', () => {
    expect(SCOPES).toEqual(['snippets', 'diffs', 'compare', 'proposeSnippets', 'proposeDiffs'])
  })

  // A plain settings flag would let any process that can write it turn the connection on.
  it('is off once a grant signed off was switched on in the file', () => {
    const signedOff = signedGrant(KEY, OFF, 1)
    expect(verifiedGrant(KEY, { ...signedOff, enabled: true })).toEqual(OFF)
    expect(verifiedGrant(KEY, { ...signedOff, enabled: true, scopes: allScopes(true) })).toEqual(
      OFF
    )
  })

  it.each([
    [
      'given a scope it was signed without',
      { scopes: { ...allScopes(false), snippets: true, diffs: true } }
    ],
    ['dated differently', { at: 2 }],
    ['signed with another mark', { mac: Buffer.from('x'.repeat(32)).toString('base64') }]
  ])('is off once the file was edited: %s', (_name, edit) => {
    const record = signedGrant(KEY, only('snippets'), 1)
    expect(verifiedGrant(KEY, record)).toEqual(only('snippets'))
    expect(verifiedGrant(KEY, { ...record, ...edit })).toEqual(OFF)
  })

  it('is off under any key but the one it was signed with', () => {
    expect(verifiedGrant(randomBytes(32), signedGrant(KEY, ALL_ON, 1))).toEqual(OFF)
  })

  it.each([[null], [undefined], ['on'], [42], [[]], [{}], [{ enabled: true }]])(
    'is off for a record that is %j',
    (record) => {
      expect(verifiedGrant(KEY, record)).toEqual(OFF)
    }
  )

  it.each([
    [{ scopes: null }],
    [{ scopes: 'all' }],
    [{ mac: 7 }],
    [{ at: '1' }],
    [{ enabled: 'true' }]
  ])('is off for a signed record with %j in it', (edit) => {
    expect(verifiedGrant(KEY, { ...signedGrant(KEY, ALL_ON, 1), ...edit })).toEqual(OFF)
  })

  it('keeps every scope off while the master switch is off', () => {
    const record = signedGrant(KEY, { isEnabled: false, scopes: allScopes(true) }, 1)
    expect(record).toMatchObject({ enabled: false, scopes: allScopes(true) })
    expect(verifiedGrant(KEY, record)).toEqual(OFF)
  })

  it('takes only a literal true as a scope, and drops names it does not know', () => {
    const scopes = { snippets: true, diffs: 'yes', admin: true }
    const record = signedGrant(KEY, { isEnabled: true, scopes }, 1)
    expect(record['scopes']).toEqual(only('snippets').scopes)
    expect(verifiedGrant(KEY, record)).toEqual(only('snippets'))
  })

  it('is kept on disk with its date and its mark, and reads back as it was signed', () => {
    keepGrant(profile, only('compare'))
    const kept = grantRecordOf(profile)
    expect(kept).toMatchObject({ enabled: true, at: profile.now, scopes: only('compare').scopes })
    expect(String(kept['mac'])).toMatch(/^[A-Za-z0-9+/]{43}=$/)
    expect(verifiedGrant(KEY, kept)).toEqual(only('compare'))
  })
})

const refusalCode = async (method: string, params?: unknown): Promise<number | undefined> =>
  (await request(sessionOver(profile), method, params)).error?.code

describe('a session, asked while the connection is off', () => {
  it.each([
    ['there is no grant file', (): void => undefined],
    [
      'the grant file is not JSON',
      (): void => {
        keepGrantRecord(profile, '{ nope')
      }
    ],
    [
      'the grant is signed off',
      (): void => {
        keepGrant(profile, OFF)
      }
    ],
    [
      'the grant was signed under another key',
      (): void => {
        keepGrantRecord(profile, signedGrant(randomBytes(32), ALL_ON, 1))
      }
    ],
    [
      'the app has made no vault key yet',
      (): void => {
        keepGrant(profile, ALL_ON)
        profile.key = null
      }
    ]
  ])('refuses every call when %s', async (_name, arrange) => {
    arrange()
    for (const [method, params] of [
      ['tools/list'],
      ['tools/call', { name: 'list_snippets' }],
      ['resources/list'],
      ['resources/read', { uri: 'diffbro://snippet/x' }]
    ] as const) {
      expect(await refusalCode(method, params)).toBe(CONNECTION_OFF)
    }
  })

  // So a client can say why nothing works.
  it('still answers initialize and ping', async () => {
    const session = sessionOver(profile)
    expect((await request(session, 'initialize', {})).result).toMatchObject({
      serverInfo: { name: 'diffbro' }
    })
    expect((await request(session, 'ping')).result).toEqual({})
  })

  it('says where it was turned off', async () => {
    const reply = await request(sessionOver(profile), 'tools/list')
    expect(reply.error?.message).toBe('The Claude connection is turned off in DiffBro Settings')
  })
})

describe('a session, asked what the grant allows', () => {
  // A grant changed in Settings takes effect on the next request, not the next launch.
  it('reads the grant again on every request', async () => {
    const session = sessionOver(profile)
    expect((await request(session, 'tools/list')).error?.code).toBe(CONNECTION_OFF)
    keepGrant(profile, only('compare'))
    expect(await toolNames(session)).toEqual(['compare_texts'])
    keepGrant(profile, OFF)
    expect((await request(session, 'tools/list')).error?.code).toBe(CONNECTION_OFF)
  })

  it('lists only the tools whose scope is on', async () => {
    keepGrant(profile, ALL_ON)
    expect(await toolNames(sessionOver(profile))).toEqual([
      'list_snippets',
      'get_snippet',
      'list_saved_diffs',
      'get_saved_diff',
      'compare_texts',
      'propose_snippet',
      'propose_comparison'
    ])
    keepGrant(profile, only('diffs', 'proposeDiffs'))
    expect(await toolNames(sessionOver(profile))).toEqual([
      'list_saved_diffs',
      'get_saved_diff',
      'propose_comparison'
    ])
    keepGrant(profile, only())
    expect(await toolNames(sessionOver(profile))).toEqual([])
  })

  // What a client is told of each tool is the contract it calls them by.
  it('describes each tool, and the arguments it takes', async () => {
    keepGrant(profile, ALL_ON)
    const reply = await request(sessionOver(profile), 'tools/list')
    const filter = {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Case-insensitive match on the name' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Every tag must be present' }
      }
    }
    const note = {
      type: 'string',
      description: 'Why you are proposing this; shown to the user beside Accept'
    }
    expect(reply.result).toEqual({
      tools: [
        {
          name: 'list_snippets',
          description: "List the user's DiffBro snippets (names, tags, language; no contents).",
          inputSchema: filter
        },
        {
          name: 'get_snippet',
          description: 'Read one snippet by id.',
          inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }
        },
        {
          name: 'list_saved_diffs',
          description: "List the user's saved comparisons (names, tags, dates; no contents).",
          inputSchema: filter
        },
        {
          name: 'get_saved_diff',
          description: 'Read one saved comparison: both sides, or a unified diff.',
          inputSchema: {
            type: 'object',
            properties: { id: { type: 'string' }, format: { enum: ['sides', 'unified'] } },
            required: ['id']
          }
        },
        {
          name: 'compare_texts',
          description: 'Unified diff of two texts, with line counts. Reads and stores nothing.',
          inputSchema: {
            type: 'object',
            properties: { left: { type: 'string' }, right: { type: 'string' } },
            required: ['left', 'right']
          }
        },
        {
          name: 'propose_snippet',
          description:
            'Offer a snippet to the user. It waits in DiffBro until they accept or discard it. A curl command is language curl, not shell: only curl runs.',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              content: { type: 'string' },
              language: { enum: [...SNIPPET_LANGUAGES] },
              tags: { type: 'array', items: { type: 'string' } },
              note
            },
            required: ['name', 'content']
          }
        },
        {
          name: 'propose_comparison',
          description:
            'Offer a two-sided comparison to the user. It waits in DiffBro until they review it.',
          inputSchema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              left: { type: 'string' },
              right: { type: 'string' },
              note
            },
            required: ['name', 'left', 'right']
          }
        }
      ]
    })
  })

  it.each([
    ['list_snippets', 'snippets'],
    ['get_snippet', 'snippets'],
    ['list_saved_diffs', 'diffs'],
    ['get_saved_diff', 'diffs'],
    ['compare_texts', 'compare'],
    ['propose_snippet', 'proposeSnippets'],
    ['propose_comparison', 'proposeDiffs']
  ])('refuses %s called by name while %s is off, whatever else is on', async (tool, scope) => {
    keepGrant(profile, { isEnabled: true, scopes: { ...allScopes(true), [scope]: false } })
    expect(await call(sessionOver(profile), tool, { id: 'x', name: 'n', content: 'c' })).toEqual({
      text: 'This is turned off in DiffBro Settings → Integrations.',
      isError: true
    })
  })

  it('refuses a tool it does not have', async () => {
    keepGrant(profile, ALL_ON)
    for (const name of ['delete_snippet', 'save_snippet', 'constructor', 'toString']) {
      expect(await call(sessionOver(profile), name)).toEqual({
        text: `Unknown tool: ${name}`,
        isError: true
      })
    }
  })
})
