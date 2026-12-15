import { carriedReason } from './carriedReason'
import type { ErrorRecord } from './ErrorRecord'
import { fieldOf } from '../WindowApi/fieldOf'
import { stringOf } from './stringOf'
import { t } from '../../../Shared/Ui/Locale/t'

function messageOf(reason: unknown): string {
  const message = fieldOf(reason, 'message')
  if (message) return stringOf(message)
  return stringOf(reason ?? t('errorNotices.unknownError'))
}

function stackOf(reason: unknown): string | undefined {
  const stack = fieldOf(reason, 'stack')
  return typeof stack === 'string' ? stack : undefined
}

// Error, string, error event or rejection: one record.
export function errorRecordOf(reported: unknown, context: string): ErrorRecord {
  if (reported instanceof Error)
    return { message: reported.message || String(reported), stack: reported.stack, context }
  if (typeof reported === 'string') return { message: reported, context }
  const reason = carriedReason(reported)
  return { message: messageOf(reason), stack: stackOf(reason), context }
}
