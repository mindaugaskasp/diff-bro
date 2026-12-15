import type { SettingsFile } from '../../Application/Ports/SettingsFile'
import type { LanSettings } from '../../Domain/Setting/LanSettings'
import { normalizedSettings } from '../../Domain/Setting/normalizedSettings'
import { settingsFileForm } from '../../Domain/Setting/settingsFileForm'
import { jsonFile } from './jsonFile'

// The settings of sharing, kept in the profile under the names the file has
// always had. A missing or corrupt file reads as the defaults.
export class SettingsFileGateway implements SettingsFile {
  public constructor(private readonly file: () => string) {}

  public settings(computerName: string): LanSettings {
    return normalizedSettings(jsonFile.parsedAt(this.file()), computerName)
  }

  public keep(settings: LanSettings): void {
    jsonFile.keepAt(this.file(), settingsFileForm(settings))
  }
}
