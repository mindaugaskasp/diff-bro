import { randomBytes } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ProposalInboxGateway } from '../../../../src/Modules/Vault/Infrastructure/ProposalInboxGateway'
import { removeFolder, temporaryFolder } from './temporaryFolder'

const KEY = randomBytes(32)
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const body = { name: 'Fix', content: 'select 1' }
const world = { root: '', folder: '' }
const gateway = (): ProposalInboxGateway => new ProposalInboxGateway(() => world.folder)

function keptId(now = 1000): string {
  const kept = gateway().keep(KEY, { kind: 'snippet', body, now })
  return 'id' in kept ? kept.id : ''
}

beforeEach(() => {
  world.root = temporaryFolder()
  world.folder = join(world.root, 'inbox')
})
afterEach(() => {
  removeFolder(world.root)
})

describe('ProposalInboxGateway', () => {
  it('keeps a proposal that is listed and read back, expiring in a week', () => {
    const id = keptId()
    const expected = { id, kind: 'snippet', createdAt: 1000, expiresAt: 1000 + WEEK_MS, body }
    expect(gateway().proposals(KEY, 2000)).toEqual([expected])
    expect(gateway().proposalAt(KEY, id, 2000)).toEqual(expected)
  })

  it('lists the oldest first', () => {
    const late = keptId(3000)
    const early = keptId(1000)
    expect(
      gateway()
        .proposals(KEY, 4000)
        .map((proposal) => proposal.id)
    ).toEqual([early, late])
  })

  it('refuses the fifty-first, and takes one again after a discard', () => {
    const ids = Array.from({ length: 50 }, () => keptId())
    expect(gateway().keep(KEY, { kind: 'snippet', body, now: 1000 })).toEqual({
      error: 'inbox-full'
    })
    gateway().discard(ids[0])
    expect(keptId()).not.toBe('')
  })

  it('deletes what expired or does not open when it lists', () => {
    const expired = keptId(1000)
    const tampered = keptId(2000)
    const file = join(world.folder, `${tampered}.json`)
    writeFileSync(file, readFileSync(file, 'utf8').replace('"snippet"', '"comparison"'))
    const live = keptId(3000)
    const listed = gateway().proposals(KEY, 1000 + WEEK_MS)
    expect(listed.map((proposal) => proposal.id)).toEqual([live])
    expect(readdirSync(world.folder)).toEqual([`${live}.json`])
    expect(expired).not.toBe(live)
  })

  it('reads nothing with another key, or at an id that is not one', () => {
    const id = keptId()
    expect(gateway().proposalAt(randomBytes(32), id, 2000)).toBeNull()
    expect(gateway().proposalAt(KEY, '../../etc/passwd', 2000)).toBeNull()
    expect(gateway().proposalAt(KEY, 7, 2000)).toBeNull()
  })

  it('discards by id only: nothing else is ever deleted', () => {
    const id = keptId()
    writeFileSync(join(world.root, 'outside.json'), 'mine')
    gateway().discard('../outside')
    gateway().discard(null)
    expect(readdirSync(world.root).toSorted()).toEqual(['inbox', 'outside.json'])
    gateway().discard(id)
    expect(readdirSync(world.folder)).toEqual([])
  })

  it('lists nothing in a folder that is not there, and makes none', () => {
    expect(gateway().proposals(KEY, 2000)).toEqual([])
    expect(readdirSync(world.root)).toEqual([])
  })
})
