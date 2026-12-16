import { describe, expect, it } from 'vitest'
import { checkDestination } from '../../../../src/Modules/Backup/Infrastructure/checkDestination'

describe('checkDestination', () => {
  it.each(['\\\\fileserver\\share\\backup.zip', '//fileserver/share/backup.zip'])(
    'refuses the network path %j before the OS reaches a server',
    (target) => {
      expect(checkDestination(target, '/app/data')).toMatch(/network/)
    }
  )
})
