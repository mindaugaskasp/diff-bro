import { describe, expect, it } from 'vitest'
import { lanPortsOf } from '../../../../src/App/MainProcess/LAN/lanPortsOf'
import type { LegacyLan } from '../../../../src/App/MainProcess/LAN/LegacyLan'
import { idleLegacyMain } from '../Legacy/idleLegacyMain'

type Logged = Parameters<LegacyLan['appendLog']>[0]

function portsLogging(logged: Logged[]): ReturnType<typeof lanPortsOf> {
  const legacy = idleLegacyMain()
  return lanPortsOf({
    ...legacy,
    lan: {
      ...legacy.lan,
      appendLog: (entry): void => {
        logged.push(entry)
      }
    }
  })
}

describe('lanPortsOf', () => {
  it('logs a note at info level and a fault at the log default', () => {
    const logged: Logged[] = []
    const ports = portsLogging(logged)
    ports.log('listening')
    ports.reportFault('the listener failed')
    expect(logged).toEqual([
      { source: 'lan', level: 'info', message: 'listening' },
      { source: 'lan', message: 'the listener failed' }
    ])
  })
})
