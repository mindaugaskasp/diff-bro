import { unwrap } from '../../../Shared/Kernel/unwrap'
import type { ClaudeClient } from '../Contract/ClaudeClient'
import type { Grant } from '../Domain/Grant/Grant'
import { isScope } from '../Domain/Grant/isScope'
import { scopesFrom } from '../Domain/Grant/scopesFrom'
import { appActions } from './appActions'
import type { ConnectionActions, Self } from './ClaudeStore'

type Switch = Pick<
  ConnectionActions,
  'requestEnable' | 'cancelEnable' | 'isEnabled' | 'scopes' | 'saveGrant'
>
type Changes = Pick<ConnectionActions, 'loadConnection' | 'confirmEnable' | 'disable' | 'setScope'>

const NO_SCOPES = scopesFrom(null)

// A reactive scopes object is a Proxy, which the bridge's structured clone
// refuses. A request main refuses for its shape is an answer here.
async function savedOver(client: ClaudeClient, { isEnabled, scopes }: Grant): Promise<Saved> {
  try {
    return await client.setClaudeConnection({ isEnabled, scopes: { ...scopes } })
  } catch {
    return { ok: false, error: 'bad-request' }
  }
}

type Saved =
  | Awaited<ReturnType<ClaudeClient['setClaudeConnection']>>
  | { readonly ok: false; readonly error: 'bad-request' }

function switchActions(client: ClaudeClient): Switch & ThisType<Self> {
  return {
    requestEnable(): void {
      this.isConfirming = true
    },
    cancelEnable(): void {
      this.isConfirming = false
    },
    isEnabled(): boolean {
      return this.connection?.isEnabled === true
    },
    scopes(): Grant['scopes'] {
      return this.connection?.scopes ?? NO_SCOPES
    },
    async saveGrant(grant): Promise<void> {
      const saved = await savedOver(client, grant)
      this.error = saved.ok ? null : saved.error
      if (saved.ok) this.connection = saved.value
    }
  }
}

// Turning the connection on shares the library with another app, so it waits
// for a yes; a scope changes only while the connection is on.
function changeActions(client: ClaudeClient): Changes & ThisType<Self> {
  return {
    async loadConnection(): Promise<void> {
      this.connection = unwrap(await client.claudeConnection({}))
    },
    async confirmEnable(): Promise<void> {
      this.isConfirming = false
      await this.saveGrant({ isEnabled: true, scopes: this.scopes() })
    },
    async disable(): Promise<void> {
      await this.saveGrant({ isEnabled: false, scopes: NO_SCOPES })
    },
    async setScope(scope, isOn): Promise<void> {
      if (!this.isEnabled() || !isScope(scope)) return
      const scopes = { ...this.scopes(), [scope]: isOn === true }
      await this.saveGrant({ isEnabled: true, scopes })
    }
  }
}

export function connectionActions(client: ClaudeClient): ConnectionActions & ThisType<Self> {
  return { ...switchActions(client), ...changeActions(client), ...appActions(client) }
}
