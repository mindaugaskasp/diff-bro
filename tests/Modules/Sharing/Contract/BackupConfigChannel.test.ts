import { describe, expect, it } from 'vitest'
import { backupConfigChannel } from '../../../../src/Modules/Sharing/Contract/BackupConfigChannel'
import { backupConfigToChannel } from '../../../../src/Modules/Sharing/Contract/BackupConfigToChannel'

describe.each([
  ['config:backup', backupConfigChannel.request],
  ['config:backupTo', backupConfigToChannel.request]
])('%s', (_name, request) => {
  it('refuses a passphrase longer than any typed one', () => {
    expect(request.safeParse({ bundle: {}, passphrase: 'p'.repeat(4096) }).success).toBe(true)
    expect(request.safeParse({ bundle: {}, passphrase: 'p'.repeat(4097) }).success).toBe(false)
  })

  it('leaves a passphrase that is no text to the service, which answers bad-request', () => {
    expect(request.safeParse({ bundle: {}, passphrase: 7 }).success).toBe(true)
  })
})
