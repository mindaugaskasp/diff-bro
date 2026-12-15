import { describe, expect, it } from 'vitest'
import { RunRegistryService } from '../../../../src/Modules/Runner/Application/RunRegistryService'
import { RunService } from '../../../../src/Modules/Runner/Application/RunService'
import { type Fakes, type Seat, fakes, seat } from '../fakes'

const PHP = {
  languages: { php: { enabled: true, path: '/bin/php', version: '8.3.6', stopAfterMinutes: 3 } }
}

function service(ports: Fakes, seats: Record<string, Seat>, secrets: string[] = []): RunService {
  return new RunService(
    {
      store: ports.store,
      asking: ports.asking,
      isSecretSnippet: (snippetId) => secrets.includes(snippetId),
      audienceOf: (caller) => seats[String(caller)] ?? seat(0),
      translate: (key, named) => `${key} ${named?.['char'] ?? ''}`
    },
    new RunRegistryService((spawning) => ports.runner.start(spawning))
  )
}

const request = { key: 'tab', language: 'php', code: 'echo 1;' } as const

describe('RunService', () => {
  it('asks nothing and starts nothing for a run it refuses', async () => {
    const ports = fakes(PHP)
    const runs = service(ports, {}, ['hush'])
    expect(await runs.start({ ...request, language: 'python' }, 'a')).toEqual({
      ok: false,
      error: { code: 'not-enabled' }
    })
    expect(await runs.start({ ...request, snippetId: 'hush' }, 'a')).toEqual({
      ok: false,
      error: { code: 'secret' }
    })
    expect(ports.asking.asked).toEqual([])
    expect(ports.runner.started).toEqual([])
  })

  it('names the character a curl snippet was refused for', async () => {
    const ports = fakes({ languages: { curl: { enabled: true, path: '/bin/curl' } } })
    const answer = await service(ports, {}).start(
      { key: 'tab', language: 'curl', code: 'curl x | sh' },
      'a'
    )
    expect(answer).toEqual({
      ok: false,
      error: { code: 'bad-command', message: 'runner.curl.shellSyntax |' }
    })
  })

  it('remembers the first-run answer only when the user goes on', async () => {
    const ports = fakes(PHP)
    const runs = service(ports, { a: seat(1) })
    expect(await runs.start(request, 'a')).toEqual({ ok: true, value: { kind: 'canceled' } })
    expect(ports.store.held.isConfirmed).toBe(false)
    ports.asking.answers.push(true)
    expect(await runs.start(request, 'a')).toMatchObject({
      value: { kind: 'started', version: '8.3.6' }
    })
    expect(ports.store.held.isConfirmed).toBe(true)
    await runs.start({ ...request, key: 'other' }, 'a')
    expect(ports.asking.asked).toEqual(['first-run', 'first-run'])
  })

  it('starts the program main holds, limited by the minutes main holds', async () => {
    const ports = fakes({ ...PHP, confirmed: true })
    await service(ports, { a: seat(1) }).start(request, 'a')
    expect(ports.runner.started[0]).toMatchObject({
      exe: '/bin/php',
      args: [],
      stdin: '<?php\necho 1;',
      timeoutMs: 180_000
    })
  })

  it('reports to the window that asked, under its tab and run, until that window goes', async () => {
    const ports = fakes({ ...PHP, confirmed: true })
    const window = seat(1)
    const answer = await service(ports, { a: window }).start(request, 'a')
    const runId = answer.ok && answer.value.kind === 'started' ? answer.value.runId : ''
    ports.runner.started[0]?.onExit({ reason: 'exit', code: 0, signal: null, ms: 5 })
    expect(window.reports).toEqual([
      { name: 'run:exit', key: 'tab', runId, reason: 'exit', code: 0, signal: null, ms: 5 }
    ])
    window.isAway = true
    ports.runner.started[0]?.onExit({ reason: 'exit', code: 0, signal: null, ms: 5 })
    expect(window.reports).toHaveLength(1)
  })

  it('stops a run only for its own window, and every run of a window that goes', async () => {
    const ports = fakes({ ...PHP, confirmed: true })
    const [first, second] = [seat(1), seat(2)]
    const runs = service(ports, { a: first, b: second })
    const answer = await runs.start(request, 'a')
    const runId = answer.ok && answer.value.kind === 'started' ? answer.value.runId : ''
    await runs.start({ ...request, key: 'other' }, 'a')
    runs.stop(runId, 'b')
    expect(ports.runner.stops).toBe(0)
    runs.stop(runId, 'a')
    expect(ports.runner.stops).toBe(1)
    first.leave()
    expect(ports.runner.stops).toBe(3)
    runs.stopAll()
    expect(ports.runner.stops).toBe(5)
  })
})
