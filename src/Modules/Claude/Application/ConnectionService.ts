import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { Grant } from '../Domain/Grant/Grant'
import { GRANT_OFF } from '../Domain/Grant/grantOff'
import { scopesFrom } from '../Domain/Grant/scopesFrom'
import type { Setup } from '../Domain/Setup/Setup'
import type { ClaudeFiles, Logged } from './Ports/ClaudeFiles'
import type { GrantSeal } from './Ports/GrantSeal'
import type { Inbox, Summary } from './Ports/Inbox'

type Fields = Record<string, unknown>

export interface ConnectionState extends Grant {
  // The vault key could not be read, so nothing can be signed or verified.
  readonly hasKeyError: boolean
  readonly setup: Pick<Setup, 'cli' | 'desktopJson'>
}

export interface ConnectionPorts {
  readonly vaultKey: () => Promise<Uint8Array | null>
  readonly seal: GrantSeal
  readonly files: ClaudeFiles
  readonly inbox: Inbox
  readonly setup: () => Setup
  readonly now: () => number
}

// The connection as Settings and the sidebar see it. The window names no file
// and never sees a key: summaries out, and one proposal by its id.
export class ConnectionService {
  public constructor(private readonly ports: ConnectionPorts) {}

  public async state(): Promise<ConnectionState> {
    const { vaultKey, seal, files, setup } = this.ports
    const key = await vaultKey()
    const grant = key ? seal.verify(key, files.grantRecord()) : GRANT_OFF
    const { cli, desktopJson } = setup()
    return { ...grant, hasKeyError: key === null, setup: { cli, desktopJson } }
  }

  // Nothing is kept without the key: a grant that cannot be signed is no grant.
  public async change(asked: {
    isEnabled: boolean
    scopes: unknown
  }): Promise<Result<ConnectionState, 'vault-key-unavailable'>> {
    const { vaultKey, seal, files, now } = this.ports
    const key = await vaultKey()
    if (!key) return err('vault-key-unavailable')
    const grant = { isEnabled: asked.isEnabled, scopes: scopesFrom(asked.scopes) }
    files.keepGrantRecord(seal.sign(key, grant, now()))
    return ok(await this.state())
  }

  public activity(): Logged[] {
    return this.ports.files.activity()
  }

  public clearActivity(): void {
    this.ports.files.clearActivity()
  }

  // What waits, by its name and note. The bodies stay in main until one is opened.
  public async proposals(): Promise<Summary[]> {
    const { vaultKey, inbox, now } = this.ports
    const key = await vaultKey()
    return key ? inbox.proposals(key, now()).map((proposal) => inbox.summary(proposal)) : []
  }

  public async proposal(id: string): Promise<(Summary & { body: Fields }) | null> {
    const { vaultKey, inbox, now } = this.ports
    const key = await vaultKey()
    const found = key ? inbox.proposal(key, id, now()) : null
    return found && { ...inbox.summary(found), body: { ...found.body } }
  }

  public isDiscarded(id: string): boolean {
    return this.ports.inbox.isDiscarded(id)
  }
}
