import { describe, expect, it } from 'vitest'
import type { LegacyMain } from '../../../../src/App/MainProcess/Legacy/LegacyMain'
import { runnerPortsOf } from '../../../../src/App/MainProcess/Runner/runnerPortsOf'
import { idleLegacyMain } from '../Legacy/idleLegacyMain'

type Runner = LegacyMain['runner']

function nativeAnswering(answers: Partial<Runner>): ReturnType<typeof runnerPortsOf>['native'] {
  const legacy = idleLegacyMain()
  return runnerPortsOf({ ...legacy, runner: { ...legacy.runner, ...answers } }).native
}

const QUESTION = { message: 'Run?', detail: '', buttons: ['Cancel', 'Run'] }

const pressedFor = (answer: unknown): Promise<number> =>
  nativeAnswering({ showMessageBox: () => Promise.resolve(answer) }).choice('caller', QUESTION)

const pickedFor = (answer: unknown): Promise<string | null> =>
  nativeAnswering({ showOpenDialog: () => Promise.resolve(answer) }).pickedFile('caller', 'Pick')

describe('runnerPortsOf', () => {
  it('answers with the button pressed, and takes no button as the cancel', async () => {
    await expect(pressedFor({ response: 1 })).resolves.toBe(1)
    await expect(pressedFor({})).resolves.toBe(0)
    await expect(pressedFor(null)).resolves.toBe(0)
  })

  it('answers the first file picked', async () => {
    await expect(pickedFor({ canceled: false, filePaths: ['/usr/bin/php', '/b'] })).resolves.toBe(
      '/usr/bin/php'
    )
  })

  it('picks nothing for a cancel or a picker that names no file', async () => {
    await expect(pickedFor({ canceled: true, filePaths: ['/usr/bin/php'] })).resolves.toBeNull()
    await expect(pickedFor({ canceled: false, filePaths: [] })).resolves.toBeNull()
    await expect(pickedFor({ canceled: false, filePaths: '/usr/bin/php' })).resolves.toBeNull()
    await expect(pickedFor({ canceled: false })).resolves.toBeNull()
  })
})
