import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { codeAddArgs } from '../Domain/Setup/codeAddArgs'
import { codeRemoveArgs } from '../Domain/Setup/codeRemoveArgs'
import { type EntryStatus, entryStatus } from '../Domain/Setup/entryStatus'
import { mergedDesktopConfig } from '../Domain/Setup/mergedDesktopConfig'
import { serverEntryOf } from '../Domain/Setup/serverEntryOf'
import type { Setup } from '../Domain/Setup/Setup'
import type { ClaudeApps, ConfigText } from './Ports/ClaudeApps'

export type Target = 'code' | 'desktop'

interface AppState {
  readonly isAvailable: boolean
  // Whether its config starts this copy of the app, another, or none.
  readonly status: EntryStatus | 'unknown'
}

export interface Apps {
  readonly code: AppState
  // Null where Claude Desktop does not ship.
  readonly desktop: AppState | null
}

export type ConnectFault = 'not-installed' | 'cli-failed' | 'unreadable-config'

export type Connected = Result<
  { readonly kind: 'connected' | 'canceled'; readonly apps: Apps },
  { readonly code: ConnectFault; readonly apps: Apps }
>

export interface AppConnectPorts {
  readonly apps: ClaudeApps
  readonly setup: () => Setup
  // Asked in main, of the user, before anything outside the app is touched.
  readonly isConfirmed: (caller: unknown, target: Target, setup: Setup) => Promise<boolean>
}

function statusOf(config: ConfigText, setup: Setup): AppState['status'] {
  return config === 'unreadable' ? 'unknown' : entryStatus(serverEntryOf(config.text), setup)
}

// Adds this app to the user's Claude apps. The window names a target, never a
// path or a command: both are worked out here.
export class AppConnectService {
  public constructor(private readonly ports: AppConnectPorts) {}

  public state(): Apps {
    const { apps, setup } = this.ports
    const isInstalled = apps.isDesktopInstalled()
    return {
      code: {
        isAvailable: apps.cliPath() !== null,
        status: statusOf(apps.codeConfigText(), setup())
      },
      desktop:
        isInstalled === null
          ? null
          : { isAvailable: isInstalled, status: statusOf(apps.desktopConfigText(), setup()) }
    }
  }

  public async connect(target: Target, caller: unknown): Promise<Connected> {
    const setup = this.ports.setup()
    if (!(await this.ports.isConfirmed(caller, target, setup))) {
      return ok({ kind: 'canceled', apps: this.state() })
    }
    const fault = target === 'code' ? await this.codeFault(setup) : this.desktopFault(setup)
    const apps = this.state()
    return fault === null ? ok({ kind: 'connected', apps }) : err({ code: fault, apps })
  }

  // An entry that is already there is removed first, so the add cannot collide.
  private async codeFault(setup: Setup): Promise<ConnectFault | null> {
    const { apps } = this.ports
    const cli = apps.cliPath()
    if (cli === null) return 'not-installed'
    try {
      if (this.state().code.status !== 'absent') await apps.runCli(cli, codeRemoveArgs())
      await apps.runCli(cli, codeAddArgs(setup))
      return null
    } catch {
      return 'cli-failed'
    }
  }

  // A config that does not parse is never written over.
  private desktopFault(setup: Setup): ConnectFault | null {
    const { apps } = this.ports
    if (apps.isDesktopInstalled() !== true) return 'not-installed'
    const config = apps.desktopConfigText()
    const merged = config === 'unreadable' ? null : mergedDesktopConfig(config.text, setup)
    if (config === 'unreadable' || merged === null) return 'unreadable-config'
    apps.keepDesktopConfig(merged, config.text)
    return null
  }
}
