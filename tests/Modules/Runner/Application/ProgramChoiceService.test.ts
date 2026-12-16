import { describe, expect, it } from 'vitest'
import { ProgramChoiceService } from '../../../../src/Modules/Runner/Application/ProgramChoiceService'
import { fakes } from '../fakes'

const FOUND = [
  { path: '/new/python3', version: '3.12.1' },
  { path: '/old/python3', version: '3.9.6' }
]

describe('ProgramChoiceService', () => {
  it('asks the user to pick when nothing is found, and a cancel there changes nothing', async () => {
    const ports = fakes()
    const choice = new ProgramChoiceService(ports)
    ports.asking.answers.push(true)
    expect(await choice.enable('python', 'a')).toEqual({ ok: true, value: { kind: 'canceled' } })
    expect(ports.store.held.languages.python.isEnabled).toBe(false)
    ports.asking.answers.push(true)
    ports.asking.picks.push('/picked/python3')
    ports.runner.versions['/picked/python3'] = 'Python 3.10.0'
    expect(await choice.enable('python', 'a')).toMatchObject({
      value: { status: { python: { isEnabled: true, path: '/picked/python3', version: '3.10.0' } } }
    })
  })

  it('names a found program by its row only, and refuses a row that is not there', async () => {
    const ports = fakes({ languages: { python: { enabled: true, path: '/old/python3' } } })
    ports.finder.programs = FOUND
    ports.runner.versions['/new/python3'] = 'Python 3.12.1'
    const choice = new ProgramChoiceService(ports)
    expect(await choice.choose('python', 0)).toEqual({ ok: false, error: 'bad-request' })
    expect(await choice.findAgain('python')).toMatchObject({
      ok: true,
      value: { kind: 'changed', status: { python: { candidates: FOUND } } }
    })
    expect(await choice.choose('python', 2)).toEqual({ ok: false, error: 'bad-request' })
    expect(await choice.choose('php', 0)).toEqual({ ok: false, error: 'bad-request' })
    expect(await choice.choose('python', 0)).toMatchObject({
      value: { status: { python: { path: '/new/python3', isEnabled: true } } }
    })
  })

  it('says so when it looked again and found nothing', async () => {
    const ports = fakes({ languages: { php: { enabled: true, path: '/bin/php' } } })
    expect(await new ProgramChoiceService(ports).findAgain('php')).toMatchObject({
      ok: true,
      value: { kind: 'changed', problem: 'none-found' }
    })
  })

  it.each([
    ['a bare name', 'php', 'not-absolute'],
    ['a network share', '//host/share/php', 'not-absolute'],
    ['an absolute path that is no program', '/bin/nothing', 'not-a-program']
  ])('refuses %s before asking anything', async (...[, path, error]) => {
    const ports = fakes()
    ports.finder.programs = [{ path: '/bin/php', version: '8.3.6' }]
    const choice = new ProgramChoiceService(ports)
    expect(await choice.usePath({ language: 'php', path }, 'a')).toEqual({ ok: false, error })
    expect(ports.asking.asked).toEqual([])
  })

  it('asks before running a typed program', async () => {
    const ports = fakes()
    ports.finder.programs = [{ path: '/bin/php', version: '8.3.6' }]
    const choice = new ProgramChoiceService(ports)
    expect(await choice.usePath({ language: 'php', path: '/bin/php' }, 'a')).toEqual({
      ok: true,
      value: { kind: 'canceled' }
    })
    expect(ports.asking.asked).toEqual(['use /bin/php'])
  })

  it('keeps the program of a language it turns off, and its minutes apart from that', () => {
    const ports = fakes({
      languages: { php: { enabled: true, path: '/bin/php', version: '8.3.6' } }
    })
    const choice = new ProgramChoiceService(ports)
    choice.change('php', { stopAfterMinutes: 9 })
    expect(choice.change('php', { isEnabled: false })).toMatchObject({
      value: { status: { php: { isEnabled: false, path: '/bin/php', stopAfterMinutes: 9 } } }
    })
  })
})
