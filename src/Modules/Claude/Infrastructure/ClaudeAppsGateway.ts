import { existsSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { ClaudeApps, ConfigText } from '../Application/Ports/ClaudeApps'
import { cliCandidates } from './cliCandidates'
import { configTextAt } from './configTextAt'
import { desktopConfigPath } from './desktopConfigPath'
import type { Machine } from './Machine'

type Environment = Readonly<Record<string, string | undefined>>

export interface AppsHost {
  // Asked each time: the home folder is the user's, not the app's.
  readonly machine: () => Machine
  readonly environment: () => Environment
  // Starts a program with arguments, never through a shell.
  readonly runProgram: (
    file: string,
    args: string[],
    options: { cwd: string; timeout: number; env: Environment }
  ) => Promise<unknown>
}

const OWNER_ONLY = 0o600
const TIMEOUT_MS = 20_000
// The CLI is the user's own app; still, registering a server needs no network of it.
const QUIET = { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1' }

// The user's Claude apps, as files in their home folder and one CLI.
export class ClaudeAppsGateway implements ClaudeApps {
  public constructor(private readonly host: AppsHost) {}

  public cliPath(): string | null {
    return cliCandidates(this.host.machine()).find((path) => existsSync(path)) ?? null
  }

  public codeConfigText(): ConfigText {
    return configTextAt(join(this.host.machine().home, '.claude.json'))
  }

  public isDesktopInstalled(): boolean | null {
    const path = desktopConfigPath(this.host.machine())
    return path === null ? null : existsSync(dirname(path))
  }

  public desktopConfigText(): ConfigText {
    const path = desktopConfigPath(this.host.machine())
    return path === null ? 'unreadable' : configTextAt(path)
  }

  // The file that was there is kept beside the new one, which is written apart
  // and renamed in.
  public keepDesktopConfig(merged: string, previous: string | null): void {
    const path = desktopConfigPath(this.host.machine())
    if (path === null) return
    if (previous !== null) writeFileSync(`${path}.diffbro-backup`, previous, { mode: OWNER_ONLY })
    writeFileSync(`${path}.tmp`, merged, { mode: OWNER_ONLY })
    renameSync(`${path}.tmp`, path)
  }

  public async runCli(cli: string, args: string[]): Promise<void> {
    const { home } = this.host.machine()
    const env = { ...this.host.environment(), ...QUIET }
    await this.host.runProgram(cli, args, { cwd: home, timeout: TIMEOUT_MS, env })
  }
}
