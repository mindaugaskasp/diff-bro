import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isProposalId } from '../Domain/isProposalId'
import { MAX_PENDING } from '../Domain/maxPending'
import type { Proposal } from '../Domain/Proposal'
import { proposalBinding } from '../Domain/proposalBinding'
import { PROPOSAL_FILE } from '../Domain/proposalFile'
import { PROPOSAL_KINDS } from '../Domain/proposalKinds'
import { PROPOSAL_TTL_MS } from '../Domain/proposalTtlMs'
import { openText } from './openText'
import { sealText } from './sealText'

type Fields = Readonly<Record<string, unknown>>

export interface Draft {
  readonly kind: string
  readonly body: Fields
  readonly now: number
}

function idsIn(folder: string): string[] {
  try {
    const ids = readdirSync(folder).map((name) => PROPOSAL_FILE.exec(name)?.[1])
    return ids.filter((id) => id !== undefined)
  } catch {
    return []
  }
}

function fieldsOf(parsed: unknown): Record<string, unknown> {
  return typeof parsed === 'object' && parsed !== null ? { ...parsed } : {}
}

// A proposal as its file holds it, when the file is the one it says it is.
function recordAt(folder: string, id: string): Fields | null {
  const record = fieldsOf(JSON.parse(readFileSync(join(folder, `${id}.json`), 'utf8')))
  return record['id'] === id && PROPOSAL_KINDS.includes(String(record['kind'])) ? record : null
}

function openedProposal(record: Fields, key: Uint8Array): Proposal | null {
  const { id, kind, createdAt, expiresAt } = record
  const plaintext = openText(key, record, proposalBinding({ id, kind, createdAt, expiresAt }))
  if (plaintext === null) return null
  const plain = { id: String(id), kind: String(kind), createdAt: Number(createdAt) }
  return { ...plain, expiresAt: Number(expiresAt), body: fieldsOf(JSON.parse(plaintext)) }
}

// What Claude proposed, each sealed under the vault key in its own file. The
// MCP process only makes them and the app only deletes them: never two writers.
export class ProposalInboxGateway {
  public constructor(private readonly folder: () => string) {}

  public keep(
    key: Uint8Array,
    { kind, body, now }: Draft
  ): { id: string } | { error: 'inbox-full' } {
    const folder = this.folder()
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    if (idsIn(folder).length >= MAX_PENDING) return { error: 'inbox-full' }
    const plain = { id: randomUUID(), kind, createdAt: now, expiresAt: now + PROPOSAL_TTL_MS }
    const box = sealText(key, JSON.stringify(body), proposalBinding(plain))
    const beside = join(folder, `.${plain.id}.tmp`)
    writeFileSync(beside, JSON.stringify({ v: 1, ...plain, ...box }), { mode: 0o600 })
    renameSync(beside, join(folder, `${plain.id}.json`))
    return { id: plain.id }
  }

  // Oldest first. What expired or does not open is deleted on the way.
  public proposals(key: Uint8Array, now: number): Proposal[] {
    const live: Proposal[] = []
    for (const id of idsIn(this.folder())) {
      const proposal = this.liveAt(key, id, now)
      if (proposal) live.push(proposal)
      else this.discard(id)
    }
    return live.toSorted((first, second) => first.createdAt - second.createdAt)
  }

  public proposalAt(key: Uint8Array, id: unknown, now: number): Proposal | null {
    return isProposalId(id) ? this.liveAt(key, id, now) : null
  }

  // Nothing is deleted for what is not an id a proposal can have.
  public discard(id: unknown): void {
    if (isProposalId(id)) rmSync(join(this.folder(), `${id}.json`), { force: true })
  }

  private liveAt(key: Uint8Array, id: string, now: number): Proposal | null {
    try {
      const record = recordAt(this.folder(), id)
      const proposal = record && openedProposal(record, key)
      return proposal && proposal.expiresAt > now ? proposal : null
    } catch {
      return null
    }
  }
}
