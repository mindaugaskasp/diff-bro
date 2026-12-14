import { describe, expect, it } from 'vitest'
import { runDetails } from '../../../../../src/Modules/Runner/Domain/Report/runDetails'

type Shown = Parameters<typeof runDetails>[0]

describe('runDetails', () => {
  it('says only which lines ran for a run that failed before main started it', () => {
    const refused: Shown = { state: 'failed', firstLine: 2, lastLine: 2, stopAfterMinutes: null }
    expect(runDetails(refused)).toEqual([{ key: 'runner.pane.line', params: { n: 2 } }])
  })
})
