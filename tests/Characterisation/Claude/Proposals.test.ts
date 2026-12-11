import { randomBytes } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { call, told, toldFields, toolNames } from './client'
import {
  type Profile,
  SCOPES,
  activityOf,
  closeProfile,
  inboxFiles,
  keepGrant,
  openProfile,
  proposalsOf,
  sessionOver,
  snippetEntry
} from './subject'

const KEY = randomBytes(32)
const EVERYTHING = {
  isEnabled: true,
  scopes: Object.fromEntries(SCOPES.map((scope) => [scope, true]))
}
const INBOX_FULL = {
  text: 'The DiffBro inbox is full; ask the user to review it first.',
  isError: true
}

let profile: Profile

beforeEach(() => {
  profile = openProfile(KEY)
  profile.snippetsText = JSON.stringify({ entries: [snippetEntry(KEY, 'plain')] })
  keepGrant(profile, EVERYTHING)
})

afterEach(() => {
  closeProfile(profile)
})

describe('what Claude can change', () => {
  // It proposes; the user accepts in the app. No tool writes the library.
  it('is nothing: every tool reads, compares or proposes', async () => {
    const names = await toolNames(sessionOver(profile))
    expect(names.filter((name) => !/^(list_|get_|compare_|propose_)/.test(name))).toEqual([])
  })

  it('is not the library, which a proposal leaves exactly as it was', async () => {
    const before = profile.snippetsText
    await call(sessionOver(profile), 'propose_snippet', { name: 'New', content: 'x' })
    expect(profile.snippetsText).toBe(before)
    expect(await told(sessionOver(profile), 'list_snippets')).toHaveLength(1)
  })
})

describe('a proposal', () => {
  it('waits in the inbox, sealed under the vault key, until the user reviews it', async () => {
    const session = sessionOver(profile)
    const answer = await toldFields(session, 'propose_snippet', {
      name: ' Fix the query ',
      content: 'SELECT secret_word',
      language: 'sql',
      tags: [' db '],
      note: 'why'
    })
    expect(answer['status']).toBe('waiting for the user to review it in DiffBro')
    expect(answer['proposalId']).toMatch(/^[0-9a-f-]{36}$/)
    expect(proposalsOf(profile)).toEqual([
      {
        kind: 'snippet',
        body: {
          name: 'Fix the query',
          note: 'why',
          content: 'SELECT secret_word',
          language: 'sql',
          tags: ['db']
        }
      }
    ])
    expect(inboxFiles(profile)).toHaveLength(1)
    expect(inboxFiles(profile)[0]).not.toContain('secret_word')
    expect(activityOf(profile)).toEqual([{ tool: 'propose_snippet', touched: 'Fix the query' }])
  })

  it('may be a comparison of two texts', async () => {
    await told(sessionOver(profile), 'propose_comparison', { name: 'C', left: 'a', right: 'b' })
    expect(proposalsOf(profile)).toEqual([
      { kind: 'comparison', body: { name: 'C', note: '', left: 'a', right: 'b' } }
    ])
  })

  it('loses a language the editor does not know, rather than keeping it', async () => {
    const session = sessionOver(profile)
    await told(session, 'propose_snippet', { name: 'n', content: 'c', language: 'brainfuck' })
    await told(session, 'propose_snippet', { name: 'n', content: 'c', language: 'auto' })
    await told(session, 'propose_snippet', { name: 'n', content: 'c' })
    expect(proposalsOf(profile).map((proposal) => proposal.body['language'])).toEqual([
      null,
      null,
      null
    ])
  })

  it.each([
    ['no name', { content: 'x' }],
    ['a blank name', { name: '  ', content: 'x' }],
    ['a name that is not text', { name: 7, content: 'x' }],
    ['a name past 200 characters', { name: 'n'.repeat(201), content: 'x' }],
    ['no content', { name: 'n' }],
    ['content past a mebibyte', { name: 'n', content: 'x'.repeat(1024 * 1024 + 1) }],
    ['content that is not text', { name: 'n', content: ['x'] }],
    ['a note past 2000 characters', { name: 'n', content: 'x', note: 'n'.repeat(2001) }],
    ['a note that is not text', { name: 'n', content: 'x', note: 7 }],
    ['tags that are not a list', { name: 'n', content: 'x', tags: 'db' }],
    [
      'more than twenty tags',
      { name: 'n', content: 'x', tags: Array.from({ length: 21 }, () => 't') }
    ],
    ['a tag that is not text', { name: 'n', content: 'x', tags: [{}] }],
    ['a tag past 40 characters', { name: 'n', content: 'x', tags: ['t'.repeat(41)] }],
    ['a tag nested four deep', { name: 'n', content: 'x', tags: ['ops/k8s/prod/eu'] }],
    ['a list for its arguments', ['n', 'x']],
    ['nothing for its arguments', undefined]
  ])('is refused with %s, and nothing is written', async (_name, args) => {
    expect((await call(sessionOver(profile), 'propose_snippet', args)).isError).toBe(true)
    expect(inboxFiles(profile)).toEqual([])
  })

  it.each([
    [{ name: 'n', left: 'a' }],
    [{ name: 'n', right: 'b' }],
    [{ left: 'a', right: 'b' }],
    [{ name: 'n', left: 'a', right: 'x'.repeat(1024 * 1024 + 1) }]
  ])('of a comparison is refused as %j, and nothing is written', async (args) => {
    expect((await call(sessionOver(profile), 'propose_comparison', args)).isError).toBe(true)
    expect(inboxFiles(profile)).toEqual([])
  })

  it('takes the longest name, note, tag and content there may be', async () => {
    await told(sessionOver(profile), 'propose_snippet', {
      name: 'n'.repeat(200),
      content: 'x'.repeat(1024 * 1024),
      note: 'n'.repeat(2000),
      tags: Array.from({ length: 20 }, () => 't'.repeat(40))
    })
    expect(proposalsOf(profile)).toHaveLength(1)
  })

  it('is refused once fifty are waiting, and not written', async () => {
    const session = sessionOver(profile)
    for (let waiting = 0; waiting < 50; waiting += 1) {
      await told(session, 'propose_snippet', { name: `n${String(waiting)}`, content: 'c' })
    }
    expect(await call(session, 'propose_snippet', { name: 'one more', content: 'c' })).toEqual(
      INBOX_FULL
    )
    expect(await call(session, 'propose_comparison', { name: 'c', left: 'a', right: 'b' })).toEqual(
      INBOX_FULL
    )
    expect(inboxFiles(profile)).toHaveLength(50)
  })
})

describe('comparing two texts', () => {
  it('answers a unified diff with its counts, and touches nothing', async () => {
    const session = sessionOver(profile)
    expect(
      await told(session, 'compare_texts', { left: 'a\nb\n', right: 'a\nc\nd\n' })
    ).toMatchObject({
      added: 2,
      removed: 1
    })
    expect(inboxFiles(profile)).toEqual([])
    expect(activityOf(profile)).toEqual([{ tool: 'compare_texts', touched: null }])
  })

  it.each([[{ left: 'a' }], [{ right: 'b' }], [{ left: 7, right: 'b' }], [{}], [undefined]])(
    'refuses %j',
    async (args) => {
      expect((await call(sessionOver(profile), 'compare_texts', args)).isError).toBe(true)
    }
  )
})
