import { randomBytes } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { call, request, resourceUris, told, toldFields, toldRows } from './client'
import {
  type Profile,
  SCOPES,
  activityOf,
  activityText,
  closeProfile,
  diffEntry,
  fileDiffEntry,
  keepGrant,
  openProfile,
  sessionOver,
  snippetEntry
} from './subject'

const KEY = randomBytes(32)
const NOT_SHARED = { text: 'No such item, or it is not shared with Claude.', isError: true }
const EVERYTHING = {
  isEnabled: true,
  scopes: Object.fromEntries(SCOPES.map((scope) => [scope, true]))
}

const lines = (count: number): string => Array.from({ length: count }, () => 'x').join('\n')

let profile: Profile

beforeEach(() => {
  profile = openProfile(KEY)
  profile.snippetsText = JSON.stringify({
    entries: [
      snippetEntry(KEY, 'plain', {
        tags: ['sql', 'ops'],
        language: 'auto',
        detected: 'sql',
        updatedAt: 9
      }),
      snippetEntry(KEY, 'hidden', { secret: true, name: 'API token' }),
      snippetEntry(KEY, 'other', { name: 'Deploy NOTES', language: 'markdown' })
    ]
  })
  profile.vaultText = JSON.stringify({
    entries: [
      diffEntry(KEY, 'mine', { tags: ['api'], format: 'json' }),
      diffEntry(KEY, 'received', { from: 'Ada' }),
      diffEntry(KEY, 'expired', { expiresAt: profile.now - 1 }),
      diffEntry(KEY, 'expiring', { expiresAt: profile.now }),
      diffEntry(KEY, 'later', { expiresAt: profile.now + 1 })
    ]
  })
  keepGrant(profile, EVERYTHING)
})

afterEach(() => {
  closeProfile(profile)
})

describe('what Claude is never shown, whatever the grant allows', () => {
  it('is a secret snippet: not listed, not read, not a resource', async () => {
    const session = sessionOver(profile)
    const listed = await toldRows(session, 'list_snippets')
    expect(listed.map((entry) => entry['id'])).toEqual(['plain', 'other'])
    expect(await call(session, 'get_snippet', { id: 'hidden' })).toEqual(NOT_SHARED)
    expect(await resourceUris(session)).not.toContain('diffbro://snippet/hidden')
    expect(
      (await request(session, 'resources/read', { uri: 'diffbro://snippet/hidden' })).error?.code
    ).toBe(-32_002)
    expect(JSON.stringify(listed)).not.toContain('API token')
  })

  it('is a diff someone else sent, or one that has expired', async () => {
    const session = sessionOver(profile)
    const listed = await toldRows(session, 'list_saved_diffs')
    expect(listed.map((entry) => entry['id'])).toEqual(['mine', 'later'])
    for (const id of ['received', 'expired', 'expiring']) {
      expect(await call(session, 'get_saved_diff', { id })).toEqual(NOT_SHARED)
      expect(
        (await request(session, 'resources/read', { uri: `diffbro://diff/${id}` })).error?.code
      ).toBe(-32_002)
    }
    expect(await resourceUris(session)).toEqual([
      'diffbro://snippet/plain',
      'diffbro://snippet/other',
      'diffbro://diff/mine',
      'diffbro://diff/later'
    ])
  })

  it('is anything at all of a kind whose scope is off', async () => {
    keepGrant(profile, { isEnabled: true, scopes: { ...EVERYTHING.scopes, snippets: false } })
    const session = sessionOver(profile)
    expect(await resourceUris(session)).toEqual(['diffbro://diff/mine', 'diffbro://diff/later'])
    expect(
      (await request(session, 'resources/read', { uri: 'diffbro://snippet/plain' })).error?.code
    ).toBe(-32_002)
    keepGrant(profile, { isEnabled: true, scopes: { ...EVERYTHING.scopes, diffs: false } })
    expect(await resourceUris(sessionOver(profile))).toEqual([
      'diffbro://snippet/plain',
      'diffbro://snippet/other'
    ])
    expect(
      (await request(sessionOver(profile), 'resources/read', { uri: 'diffbro://diff/mine' })).error
        ?.code
    ).toBe(-32_002)
  })

  // The sealed text is bound to its metadata: an entry edited on disk does not open.
  it('is an entry whose metadata was changed on disk', async () => {
    const edited = { ...snippetEntry(KEY, 'plain'), createdAt: 2 }
    profile.snippetsText = JSON.stringify({ entries: [edited] })
    expect(await call(sessionOver(profile), 'get_snippet', { id: 'plain' })).toEqual(NOT_SHARED)
    const moved = { ...diffEntry(KEY, 'mine'), from: null, expiresAt: profile.now + 5 }
    profile.vaultText = JSON.stringify({ entries: [moved] })
    expect(await call(sessionOver(profile), 'get_saved_diff', { id: 'mine' })).toEqual(NOT_SHARED)
  })
})

describe('what Claude is shown of the library', () => {
  it('is names, tags and dates when listing, never contents', async () => {
    const session = sessionOver(profile)
    expect(await told(session, 'list_snippets')).toEqual([
      { id: 'plain', name: 'name plain', language: 'sql', tags: ['sql', 'ops'], updatedAt: 9 },
      { id: 'other', name: 'Deploy NOTES', language: 'markdown', tags: [], updatedAt: 1 }
    ])
    expect(await told(session, 'list_saved_diffs')).toEqual([
      {
        id: 'mine',
        name: 'diff mine',
        format: 'json',
        tags: ['api'],
        createdAt: 1,
        expiresAt: null
      },
      {
        id: 'later',
        name: 'diff later',
        format: null,
        tags: [],
        createdAt: 1,
        expiresAt: profile.now + 1
      }
    ])
  })

  it('is filtered by a part of the name, in any case, and by every tag given', async () => {
    const session = sessionOver(profile)
    const ids = async (filter: unknown): Promise<unknown[]> =>
      (await toldRows(session, 'list_snippets', filter)).map((entry) => entry['id'])
    expect(await ids({ query: 'deploy' })).toEqual(['other'])
    expect(await ids({ query: 'NAME' })).toEqual(['plain'])
    expect(await ids({ tags: ['sql'] })).toEqual(['plain'])
    expect(await ids({ tags: ['sql', 'ops'] })).toEqual(['plain'])
    expect(await ids({ tags: ['sql', 'api'] })).toEqual([])
    expect(await ids({ query: 'zzz' })).toEqual([])
    expect(await ids(['not', 'a', 'filter'])).toEqual(['plain', 'other'])
  })

  it.each([
    [{ query: 7 }, 'query must be a string'],
    [{ query: 'q'.repeat(201) }, 'query is longer than 200 characters'],
    [{ tags: 'sql' }, 'tags must be an array of strings'],
    [{ tags: [7] }, 'tags must be a string'],
    [{ tags: [' '] }, 'tags is required'],
    [
      { tags: Array.from({ length: 21 }, (_unused, index) => `t${String(index)}`) },
      'tags holds more than 20'
    ],
    [{ tags: ['a/b/c/d'] }, 'tags: "a/b/c/d" nests deeper than 3 levels']
  ])('refuses a filter of %j', async (filter, message) => {
    expect(await call(sessionOver(profile), 'list_snippets', filter)).toEqual({
      text: message,
      isError: true
    })
  })

  it('is one snippet by its id, opened under the vault key', async () => {
    const session = sessionOver(profile)
    expect(await told(session, 'get_snippet', { id: 'plain' })).toEqual({
      name: 'name plain',
      content: 'body plain'
    })
    for (const args of [{}, { id: '' }, { id: 7 }, { id: 'x'.repeat(101) }, undefined]) {
      expect((await call(session, 'get_snippet', args)).isError).toBe(true)
    }
    expect(await call(session, 'get_snippet', { id: 'missing' })).toEqual(NOT_SHARED)
  })

  it('is one saved comparison, as its two sides or as a unified diff', async () => {
    const session = sessionOver(profile)
    expect(await told(session, 'get_saved_diff', { id: 'mine' })).toEqual({
      name: 'diff mine',
      left: { name: 'l', text: 'a\nb\n' },
      right: { name: '', text: 'a\nc\n' }
    })
    const unified = await toldFields(session, 'get_saved_diff', { id: 'mine', format: 'unified' })
    expect(unified).toMatchObject({ name: 'diff mine', added: 1, removed: 1 })
    expect(unified['patch']).toContain('-b\n+c')
    expect(await call(session, 'get_saved_diff', { id: 'mine', format: 'html' })).toEqual({
      text: 'format must be "sides" or "unified"',
      isError: true
    })
  })

  it('says so when a side is too long to compare here, which is past four thousand lines', async () => {
    const session = sessionOver(profile)
    expect(await call(session, 'compare_texts', { left: lines(4001), right: 'y' })).toEqual({
      text: 'Too many lines to compare here; open it in DiffBro',
      isError: true
    })
    expect((await call(session, 'compare_texts', { left: lines(4000), right: 'y' })).isError).toBe(
      false
    )
  })

  it('reads the two files of a file comparison by their names', async () => {
    const files = {
      left: { name: 'a.json', content: '{}' },
      right: { name: 'b.json', content: '[]' }
    }
    profile.vaultText = JSON.stringify({ entries: [fileDiffEntry(KEY, 'files', files)] })
    expect(await told(sessionOver(profile), 'get_saved_diff', { id: 'files' })).toMatchObject({
      left: { name: 'a.json', text: '{}' },
      right: { name: 'b.json', text: '[]' }
    })
  })

  it('is nothing for a library file that is missing or cannot be read', async () => {
    for (const text of [null, 'not json', 'null', '{"entries":7}', '[]']) {
      profile.snippetsText = text
      profile.vaultText = text
      const session = sessionOver(profile)
      expect(await told(session, 'list_snippets')).toEqual([])
      expect(await told(session, 'list_saved_diffs')).toEqual([])
      expect(await resourceUris(session)).toEqual([])
    }
  })
})

describe('what the user is told Claude did', () => {
  it('is each call by its tool and the name of the item it read, newest first', async () => {
    const session = sessionOver(profile)
    await call(session, 'list_snippets')
    await call(session, 'get_snippet', { id: 'plain' })
    await call(session, 'get_snippet', { id: 'hidden' })
    await call(session, 'get_saved_diff', { id: 'mine' })
    await request(session, 'resources/read', { uri: 'diffbro://snippet/other' })
    expect(activityOf(profile)).toEqual([
      { tool: 'read_resource', touched: 'Deploy NOTES' },
      { tool: 'get_saved_diff', touched: 'diff mine' },
      { tool: 'get_snippet', touched: null },
      { tool: 'get_snippet', touched: 'name plain' },
      { tool: 'list_snippets', touched: null }
    ])
  })

  it('never holds what was read, only that it was', async () => {
    const session = sessionOver(profile)
    await call(session, 'get_snippet', { id: 'plain' })
    await call(session, 'compare_texts', { left: 'left side', right: 'right side' })
    expect(activityText(profile)).not.toContain('body plain')
    expect(activityText(profile)).not.toContain('left side')
  })
})
