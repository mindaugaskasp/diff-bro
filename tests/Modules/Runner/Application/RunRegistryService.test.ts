import { describe, expect, it } from 'vitest'
import type { Spawning } from '../../../../src/Modules/Runner/Application/Ports/ProgramRunner'
import { RunRegistryService } from '../../../../src/Modules/Runner/Application/RunRegistryService'

const spawning = { exe: '/bin/x', args: ['-u'], stdin: 'code', timeoutMs: 7 }
const quiet = { onOutput: (): void => undefined, onExit: (): void => undefined }

describe('RunRegistryService', () => {
  it('hands the starter what it was given, and nothing of who asked', () => {
    const started: Spawning[] = []
    const registry = new RunRegistryService((given) => {
      started.push(given)
      return { stop: (): void => undefined }
    })
    registry.begin({ owner: 3, key: 'tab', ...spawning, ...quiet })
    expect(started[0]).toMatchObject(spawning)
    expect(started[0]).not.toHaveProperty('owner')
    expect(started[0]).not.toHaveProperty('key')
  })

  it('does not forget a run when the one it replaced reports its exit late', () => {
    const exits: (() => void)[] = []
    let stops = 0
    const registry = new RunRegistryService(({ onExit }) => {
      exits.push(() => {
        onExit({ reason: 'stopped', code: null, signal: null, ms: 1 })
      })
      return {
        stop: (): void => {
          stops += 1
        }
      }
    })
    registry.begin({ owner: 1, key: 'tab', ...spawning, ...quiet })
    const second = registry.begin({ owner: 1, key: 'tab', ...spawning, ...quiet })
    exits[0]?.()
    registry.stop(second)
    expect(stops).toBe(2)
  })
})
