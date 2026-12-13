import { readFileSync, writeFileSync } from 'node:fs'
import type { SettingsStore } from '../Application/Ports/SettingsStore'
import { fileFormOf } from '../Domain/Setting/fileFormOf'
import type { RunnerSettings } from '../Domain/Setting/RunnerSettings'
import { settingsFrom } from '../Domain/Setting/settingsFrom'

// The runners file: outside the stores the window can save, so the window
// cannot point a language at a program.
export class RunnerSettingsGateway implements SettingsStore {
  public constructor(private readonly file: () => string) {}

  // A file that is missing or corrupt is every language off.
  public settings(): RunnerSettings {
    try {
      const found: unknown = JSON.parse(readFileSync(this.file(), 'utf8'))
      return settingsFrom(found)
    } catch {
      return settingsFrom(null)
    }
  }

  public keep(settings: RunnerSettings): void {
    writeFileSync(this.file(), JSON.stringify(fileFormOf(settings), null, 2))
  }
}
