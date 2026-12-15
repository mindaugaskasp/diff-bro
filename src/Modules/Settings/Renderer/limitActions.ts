import { clampBackupHours } from '../Domain/Backup/clampBackupHours'
import { clampNumber } from '../Domain/Limit/clampNumber'
import { FILE_TYPE_LIMITS } from '../Domain/Limit/fileTypeLimits'
import { NUMERIC_LIMITS } from '../Domain/Limit/numericLimits'
import { sanitizeSize } from '../Domain/DialogSize/sanitizeSize'
import type { LimitActions, LimitName, SettingsSelf } from './SettingsStore'

const isLimitName = (name: string): name is LimitName => name in NUMERIC_LIMITS

// Each is put back in range here too, so that nothing out of it reaches
// the file.
export function limitActions(): LimitActions & ThisType<SettingsSelf> {
  return {
    setFileSizeLimitMb(type, megabytes): void {
      const limit = FILE_TYPE_LIMITS[type]
      if (!limit) return
      const kept = clampNumber(megabytes, limit.default, 1, limit.cap)
      this.fileSizeLimitsMb = { ...this.fileSizeLimitsMb, [type]: kept }
      this.persist()
    },
    setDialogSize(name, size): void {
      const kept = sanitizeSize(size)
      if (!kept) return
      this.dialogSizes = { ...this.dialogSizes, [name]: kept }
      this.persist()
    },
    setLimit(name, stated): void {
      if (!isLimitName(name)) return
      const { default: fallback, min, max } = NUMERIC_LIMITS[name]
      this[name] = clampNumber(stated, fallback, min, max)
      this.persist()
    },
    setAutoBackupHours(hours): void {
      this.autoBackupHours = clampBackupHours(hours)
      this.persist()
    }
  }
}
