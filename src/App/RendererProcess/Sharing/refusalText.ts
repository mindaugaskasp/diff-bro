import { refusalKey } from '../../../Modules/Sharing/renderer'
import { t } from '../../../Shared/Ui/Locale/t'

// What a refusal of sealing or opening says.
export function refusalText(code: unknown, fallbackKey?: string): string {
  return t(fallbackKey === undefined ? refusalKey(code) : refusalKey(code, fallbackKey))
}
