import { describe, expect, it } from 'vitest'
import { isDebugLaunch } from './mainSubject'

// Chromium's command line, which answers through its own `this`.
class CommandLine {
  public readonly asked: string[] = []
  readonly #switches: ReadonlySet<string>

  public constructor(switches: readonly string[]) {
    this.#switches = new Set(switches)
  }

  public hasSwitch(name: string): boolean {
    this.asked.push(name)
    return this.#switches.has(name)
  }
}

const switches =
  (...names: string[]) =>
  (name: string): boolean =>
    names.includes(name)

describe('isDebugLaunch', () => {
  it.each(['remote-debugging-port', 'remote-debugging-pipe'])(
    'flags a launch with --%s: it hands the renderer, and window.api, to whoever connects',
    (name) => {
      expect(isDebugLaunch(switches(name))).toBe(true)
    }
  )

  it('lets an ordinary launch through', () => {
    expect(isDebugLaunch(switches('user-data-dir', 'hidden'))).toBe(false)
  })
})

describe('isDebugLaunch — what it asks', () => {
  it('asks for both debugging switches, port first', () => {
    const commandLine = new CommandLine(['hidden'])
    expect(isDebugLaunch((name) => commandLine.hasSwitch(name))).toBe(false)
    expect(commandLine.asked).toEqual(['remote-debugging-port', 'remote-debugging-pipe'])
  })

  it('stops asking at the first switch it finds', () => {
    const commandLine = new CommandLine(['remote-debugging-port'])
    expect(isDebugLaunch((name) => commandLine.hasSwitch(name))).toBe(true)
    expect(commandLine.asked).toEqual(['remote-debugging-port'])
  })

  it('ignores the other debugging switches', () => {
    expect(isDebugLaunch(switches('inspect', 'inspect-brk', 'remote-debugging-address'))).toBe(
      false
    )
  })
})
