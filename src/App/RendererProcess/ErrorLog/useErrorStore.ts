import { defineStore } from 'pinia'
import type { CaptureVerdict } from './CaptureVerdict'
import { errorRecordOf } from './errorRecordOf'
import { isIgnorableError } from './isIgnorableError'
import { logQuietly } from './logQuietly'

// The same error again inside this long is dropped, so a render loop cannot
// flood the log or the dialog.
const THROTTLE_MS = 3000

interface ErrorState {
  ['visible']: boolean
  lastError: { readonly message: string; readonly when: number } | null
  lastSignature: string
  lastAt: number
}

const emptyState = (): ErrorState => ({
  ['visible']: false,
  lastError: null,
  lastSignature: '',
  lastAt: 0
})

// Uncaught renderer errors: the local log and a report dialog.
export const useErrorStore = defineStore('error', {
  state: emptyState,
  actions: {
    capture(reported: unknown, context = ''): CaptureVerdict {
      if (isIgnorableError(reported)) return 'ignored'
      const record = errorRecordOf(reported, context)
      const signature = `${record.context}|${record.message}`
      const now = Date.now()
      if (signature === this.lastSignature && now - this.lastAt < THROTTLE_MS) return 'recorded'
      this.lastSignature = signature
      this.lastAt = now
      logQuietly(record)
      this.lastError = { message: record.message, when: now }
      this.visible = true
      return 'recorded'
    },
    dismiss(): void {
      this.visible = false
    }
  }
})
