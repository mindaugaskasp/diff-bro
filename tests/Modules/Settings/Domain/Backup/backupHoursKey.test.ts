import { describe, expect, it } from 'vitest'
import { BACKUP_HOURS } from '../../../../../src/Modules/Settings/Domain/Backup/backupHours'
import { backupHoursKey } from '../../../../../src/Modules/Settings/Domain/Backup/backupHoursKey'
import { t } from '../../../../../src/Shared/Ui/Locale/t'

describe('how often a backup may be taken, in words', () => {
  it('names an hour and a day, and counts the rest', () => {
    expect(backupHoursKey(1)).toBe('backupSettings.everyHour')
    expect(backupHoursKey(24)).toBe('backupSettings.everyDay')
    expect(backupHoursKey(6)).toBe('backupSettings.everyHours')
  })

  it('reads as the pane always said it', () => {
    expect(BACKUP_HOURS.map((hours) => t(backupHoursKey(hours), { n: hours }))).toEqual(
      BACKUP_HOURS.map((hours) => {
        if (hours === 1) return 'hour'
        return hours === 24 ? 'day' : `${String(hours)} hours`
      })
    )
  })
})
