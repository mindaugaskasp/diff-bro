import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useRunnerStore } from '../../../../src/App/RendererProcess/Runner/useRunnerStore'
import { recordingApi } from '../recordingApi'

type Listener = (report: unknown) => void

const STARTED = {
  ok: true,
  value: { kind: 'started', runId: 'run-1', version: 'v', stopAfterMinutes: 1 }
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('useRunnerStore', () => {
  it('asks main through window.api for every settings change', async () => {
    const api = recordingApi({
      runnerStatus: async () =>
        Promise.resolve({ ok: true, value: { python: { isEnabled: true } } })
    })
    const runner = useRunnerStore()
    await runner.load()
    await runner.enable('python')
    await runner.browse('python')
    await runner.choose('python', 2)
    await runner.usePath('python', '/usr/bin/python3')
    await runner.findAgain('python')
    await runner.disable('python')
    await runner.setStopAfter('python', 5)
    expect(api.calls.map((call) => [call.channel, call.given[0]])).toEqual([
      ['runnerStatus', {}],
      ['enableLanguage', { language: 'python' }],
      ['browseProgram', { language: 'python' }],
      ['chooseProgram', { language: 'python', index: 2 }],
      ['useProgramPath', { language: 'python', path: '/usr/bin/python3' }],
      ['findPrograms', { language: 'python' }],
      ['disableLanguage', { language: 'python' }],
      ['setStopAfter', { language: 'python', minutes: 5 }]
    ])
    expect(runner.isEnabled('python')).toBe(true)
  })

  it('starts and stops a run through main, and shows what main reports', async () => {
    const heard = new Map<string, Listener>()
    const listenOn =
      (channel: string) =>
      (listener: Listener): void => {
        heard.set(channel, listener)
      }
    const api = recordingApi({
      startRun: async () => Promise.resolve(STARTED),
      stopRun: async () => Promise.resolve({ ok: true, value: {} }),
      onRunOutput: listenOn('output'),
      onRunExit: listenOn('exit')
    })
    const runner = useRunnerStore()
    await runner.start('tab', { language: 'python', code: 'print(1)' })
    heard.get('output')?.({ key: 'tab', runId: 'run-1', stream: 'out', text: '1\n' })
    runner.stop('tab')
    heard.get('exit')?.({ key: 'tab', runId: 'run-1', reason: 'exit', code: 0, ms: 3 })
    expect(api.callsTo('startRun')).toEqual([
      [{ key: 'tab', language: 'python', code: 'print(1)', snippetId: null }]
    ])
    expect(api.callsTo('stopRun')).toEqual([[{ runId: 'run-1' }]])
    expect([runner.outputText('tab'), runner.runFor('tab')?.code]).toEqual(['1\n', 0])
  })
})
