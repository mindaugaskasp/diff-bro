import { randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_PENDING,
  PROPOSAL_KINDS,
  PROPOSAL_TTL_MS,
  isDiscarded,
  keepProposal,
  proposalAt,
  proposalsIn,
  summaryOf
} from './inboxSubject'

const KEY = randomBytes(32)
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const body = { name: 'Fix', note: 'why', content: 'select 1', language: 'sql', tags: ['db'] }
const draft = { kind: 'snippet', body, now: 1000 }
const world = { root: '', folder: '' }

const keptId = (kept: { id: string } | { refusal: string }): string => ('id' in kept ? kept.id : '')
const fileOf = (id: string): string => join(world.folder, `${id}.json`)
function recordOf(id: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(readFileSync(fileOf(id), 'utf8'))
  return typeof parsed === 'object' && parsed !== null
    ? Object.fromEntries(Object.entries(parsed))
    : {}
}

function rewrite(id: string, change: Record<string, unknown>): void {
  writeFileSync(fileOf(id), JSON.stringify({ ...recordOf(id), ...change }))
}

beforeEach(() => {
  world.root = mkdtempSync(join(tmpdir(), 'diffbro-vault-inbox-'))
  world.folder = join(world.root, 'inbox')
})
afterEach(() => {
  rmSync(world.root, { recursive: true, force: true })
})

describe('a proposal that must not be read', () => {
  it.each([
    ['another kind', { kind: 'comparison' }],
    ['an earlier making', { createdAt: 999 }],
    ['a later expiry', { expiresAt: 1000 + 2 * WEEK_MS }]
  ])('is not read once it claims %s, and is deleted when listed', (_what, change) => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    rewrite(id, change)
    expect(proposalAt(world.folder, KEY, id, 2000)).toBeNull()
    expect(proposalsIn(world.folder, KEY, 2000)).toEqual([])
    expect(readdirSync(world.folder)).toEqual([])
  })

  it('is not read under another file’s name', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    const other = '11111111-2222-3333-4444-555555555555'
    writeFileSync(fileOf(other), readFileSync(fileOf(id)))
    expect(proposalAt(world.folder, KEY, other, 2000)).toBeNull()
    expect(proposalAt(world.folder, KEY, id, 2000)?.body).toEqual(body)
  })

  it('is not read once its id inside is changed to match another file’s name', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    const other = '11111111-2222-3333-4444-555555555555'
    writeFileSync(fileOf(other), JSON.stringify({ ...recordOf(id), id: other }))
    expect(proposalAt(world.folder, KEY, other, 2000)).toBeNull()
  })

  it('is not read with another key', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    expect(proposalAt(world.folder, randomBytes(32), id, 2000)).toBeNull()
  })

  it('is not read once its ciphertext is changed or cut short', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    const sealed = Buffer.from(String(recordOf(id)['data']), 'base64')
    rewrite(id, { ['data']: sealed.subarray(0, sealed.length - 1).toString('base64') })
    expect(proposalAt(world.folder, KEY, id, 2000)).toBeNull()
  })

  it.each([
    ['is cut short', '{"v":1,"id":"'],
    ['is empty', ''],
    ['holds null', 'null'],
    ['holds a list', '[]']
  ])('is not read from a file that %s', (_what, text) => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    writeFileSync(fileOf(id), text)
    expect(proposalAt(world.folder, KEY, id, 2000)).toBeNull()
    expect(proposalsIn(world.folder, KEY, 2000)).toEqual([])
    expect(readdirSync(world.folder)).toEqual([])
  })

  it('is not read as a kind there is none of, sealed as it may be', () => {
    const id = keptId(keepProposal(world.folder, KEY, { ...draft, kind: 'macro' }))
    expect(PROPOSAL_KINDS).toEqual(['snippet', 'comparison'])
    expect(proposalAt(world.folder, KEY, id, 2000)).toBeNull()
  })

  it('is not read from the moment it expires, and is deleted when listed', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    const expiry = 1000 + WEEK_MS
    expect(proposalAt(world.folder, KEY, id, expiry - 1)?.id).toBe(id)
    expect(proposalAt(world.folder, KEY, id, expiry)).toBeNull()
    expect(readdirSync(world.folder)).toHaveLength(1)
    expect(proposalsIn(world.folder, KEY, expiry)).toEqual([])
    expect(readdirSync(world.folder)).toEqual([])
  })

  it.each([
    ['a path out of the folder', '../../etc/passwd'],
    ['a file name', 'vault.json'],
    ['an id in capitals', '11111111-2222-3333-4444-55555555555A'],
    ['an id with a path before it', 'x/11111111-2222-3333-4444-555555555555'],
    ['nothing', ''],
    ['a number', 7],
    ['null', null]
  ])('is not read or deleted by %s', (_what, id) => {
    keepProposal(world.folder, KEY, draft)
    expect(proposalAt(world.folder, KEY, id, 2000)).toBeNull()
    expect(isDiscarded(world.folder, id)).toBe(false)
    expect(readdirSync(world.folder)).toHaveLength(1)
  })
})

describe('keeping proposals', () => {
  it('keeps one that is listed and read back', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    const expected = { id, kind: 'snippet', createdAt: 1000, expiresAt: 1000 + WEEK_MS, body }
    expect(PROPOSAL_TTL_MS).toBe(WEEK_MS)
    expect(proposalsIn(world.folder, KEY, 2000)).toEqual([expected])
    expect(proposalAt(world.folder, KEY, id, 2000)).toMatchObject(expected)
  })

  it('keeps each as one file named by its id, with nothing of the body readable in it', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(readdirSync(world.folder)).toEqual([`${id}.json`])
    const record = recordOf(id)
    expect(Object.keys(record).toSorted()).toEqual([
      'createdAt',
      'data',
      'expiresAt',
      'id',
      'iv',
      'kind',
      'v'
    ])
    expect(record).toMatchObject({ v: 1, id, kind: 'snippet', createdAt: 1000 })
    expect(readFileSync(fileOf(id), 'utf8')).not.toContain('select 1')
  })

  it.skipIf(process.platform === 'win32')('keeps them private to this user', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    expect(statSync(world.folder).mode & 0o777).toBe(0o700)
    expect(statSync(fileOf(id)).mode & 0o777).toBe(0o600)
  })

  it('lists the oldest first, whatever order they were kept in', () => {
    const late = keptId(keepProposal(world.folder, KEY, { ...draft, now: 3000 }))
    const early = keptId(keepProposal(world.folder, KEY, { ...draft, now: 1000 }))
    const middle = keptId(keepProposal(world.folder, KEY, { ...draft, now: 2000 }))
    const listed = proposalsIn(world.folder, KEY, 4000).map((proposal) => proposal.id)
    expect(listed).toEqual([early, middle, late])
  })

  it('lists nothing in a folder that is not there, and makes none', () => {
    expect(proposalsIn(world.folder, KEY, 2000)).toEqual([])
    expect(readdirSync(world.root)).toEqual([])
  })

  it('takes no notice of other files in the folder, and leaves them', () => {
    keepProposal(world.folder, KEY, draft)
    writeFileSync(join(world.folder, 'notes.txt'), 'mine')
    writeFileSync(join(world.folder, '.11111111-2222-3333-4444-555555555555.tmp'), 'half')
    expect(proposalsIn(world.folder, KEY, 2000)).toHaveLength(1)
    expect(readdirSync(world.folder)).toHaveLength(3)
  })

  it('keeps fifty and refuses the next, until one is discarded', () => {
    expect(MAX_PENDING).toBe(50)
    const ids = Array.from({ length: MAX_PENDING }, () =>
      keptId(keepProposal(world.folder, KEY, draft))
    )
    expect(keepProposal(world.folder, KEY, draft)).toEqual({ refusal: 'inbox-full' })
    expect(readdirSync(world.folder)).toHaveLength(MAX_PENDING)
    expect(isDiscarded(world.folder, ids[0])).toBe(true)
    expect(keptId(keepProposal(world.folder, KEY, draft))).not.toBe('')
  })

  it('discards one by its id, and says so again when it is already gone', () => {
    const id = keptId(keepProposal(world.folder, KEY, draft))
    expect(isDiscarded(world.folder, id)).toBe(true)
    expect(readdirSync(world.folder)).toEqual([])
    expect(isDiscarded(world.folder, id)).toBe(true)
    expect(proposalAt(world.folder, KEY, id, 2000)).toBeNull()
  })
})

describe('what a list shows of a proposal', () => {
  const proposal = { id: 'p1', kind: 'snippet', createdAt: 1000, expiresAt: 9000, body }

  it('is its name, note, language and tags, never its content', () => {
    expect(summaryOf(proposal)).toEqual({
      id: 'p1',
      kind: 'snippet',
      createdAt: 1000,
      expiresAt: 9000,
      name: 'Fix',
      note: 'why',
      language: 'sql',
      tags: ['db']
    })
  })

  it('is an empty note, no language and no tags where the body has none', () => {
    const bare = summaryOf({ ...proposal, kind: 'comparison', body: { name: 'A vs B', left: 'a' } })
    expect(bare).toMatchObject({ name: 'A vs B', note: '', language: null, tags: [] })
    expect(bare).not.toHaveProperty('left')
  })
})
