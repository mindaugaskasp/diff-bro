import { describe, expect, it } from 'vitest'
import { backupConfigToChannel } from '../../../../src/Modules/Sharing/Contract/BackupConfigToChannel'

describe('config:backupTo', () => {
  it('carries no destination: the window cannot name the file a backup is written to', () => {
    const parsed = backupConfigToChannel.request.parse({
      bundle: {},
      passphrase: 'correct horse',
      target: '/Users/me/.ssh/authorized_keys'
    })
    expect(parsed).not.toHaveProperty('target')
  })
})
