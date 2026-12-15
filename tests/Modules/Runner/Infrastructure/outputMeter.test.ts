import { describe, expect, it } from 'vitest'
import type { Chunk } from '../../../../src/Modules/Runner/Application/Ports/ProgramRunner'
import { outputMeter } from '../../../../src/Modules/Runner/Infrastructure/outputMeter'

describe('outputMeter', () => {
  it('passes nothing on once the limit is used up, and says so once', () => {
    const passed: Chunk[] = []
    let fullCount = 0
    const meter = outputMeter({
      maxOutputBytes: 4,
      onOutput: (chunk): void => {
        passed.push(chunk)
      },
      onFull: (): void => {
        fullCount += 1
      }
    })
    meter('out', 'abcdef')
    meter('err', 'more')
    expect(passed).toEqual([{ stream: 'out', text: 'abcd' }])
    expect(fullCount).toBe(1)
  })
})
