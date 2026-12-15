import { describe, expect, it } from 'vitest'
import { lanSession } from '../../../../../src/Modules/LAN/Infrastructure/Runtime/lanSession'

describe('lanSession', () => {
  it("opens nothing on the platform's own sockets while sharing is off", async () => {
    const session = lanSession({
      settings: { isEnabled: false, isVisible: true, name: 'Me' },
      selfFp: 'ff'.repeat(16),
      onChange: (): void => undefined
    })
    await session.start()
    expect(session.isOnline()).toBe(false)
    expect(session.peers()).toEqual([])
    await session.stop()
  })
})
