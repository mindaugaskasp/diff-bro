import { describe, expect, it, vi } from 'vitest'

const logged = vi.hoisted((): unknown[] => [])

vi.mock('../../../../src/App/MainProcess/ErrorLog/appendLog', () => ({
  appendLog: (record: unknown): void => {
    logged.push(record)
  }
}))

const { logStepFailure } = await import('../../../../src/App/MainProcess/Boot/logStepFailure')

describe('logStepFailure', () => {
  it('logs a failed step with its message and stack', () => {
    logged.length = 0
    const fault = new Error('menu broke')
    logStepFailure('menu', fault)
    expect(logged).toEqual([
      { source: 'main', message: 'Startup step menu failed: menu broke', stack: fault.stack }
    ])
  })

  it('logs a step that threw something other than an Error as it reads', () => {
    logged.length = 0
    logStepFailure('tray', 'no icon')
    logStepFailure('lan', { message: 'gone', stack: 3 })
    expect(logged).toEqual([
      { source: 'main', message: 'Startup step tray failed: no icon', stack: undefined },
      { source: 'main', message: 'Startup step lan failed: gone', stack: undefined }
    ])
  })
})
