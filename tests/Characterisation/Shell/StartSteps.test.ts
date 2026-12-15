import { describe, expect, it, vi } from 'vitest'
import { runSteps } from './mainSubject'

// A promise-like whose catch needs its own `this`, the way a real Promise does.
class Deferred {
  readonly #reason: unknown
  readonly #isRejected: boolean

  public constructor(isRejected: boolean, reason?: unknown) {
    this.#isRejected = isRejected
    this.#reason = reason
  }

  public ['catch'](onRejected: (reason: unknown) => void): this {
    if (this.#isRejected) {
      queueMicrotask(() => {
        onRejected(this.#reason)
      })
    }
    return this
  }
}

const throwing =
  (message: string): (() => never) =>
  (): never => {
    throw new Error(message)
  }

const recording =
  (ran: string[], name: string): (() => void) =>
  (): void => {
    ran.push(name)
  }

const throwsText = (): never => {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- characterises a non-Error throw
  throw 'plain text'
}

const errorSpy = (): ReturnType<typeof vi.fn<(name: string, failure: unknown) => void>> =>
  vi.fn<(name: string, failure: unknown) => void>()

describe('runSteps', () => {
  it('runs every step after one throws, and reports the one that did', () => {
    const ran: string[] = []
    const onError = errorSpy()
    runSteps(
      [
        ['menu', recording(ran, 'menu')],
        ['tray', throwing('Failed to load image')],
        ['lan', recording(ran, 'lan')]
      ],
      onError
    )
    expect(ran).toEqual(['menu', 'lan'])
    expect(onError).toHaveBeenCalledWith(
      'tray',
      expect.objectContaining({ message: 'Failed to load image' })
    )
  })

  it('reports a step whose promise rejects without holding up the rest', async () => {
    const onError = errorSpy()
    const ran: string[] = []
    runSteps(
      [
        ['lan', async (): Promise<never> => Promise.reject(new Error('no interfaces'))],
        ['cli', recording(ran, 'cli')]
      ],
      onError
    )
    expect(ran).toEqual(['cli'])
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith('lan', expect.any(Error))
    })
  })
})

describe('runSteps — the edges', () => {
  it('runs the steps in order and reports nothing when all succeed', async () => {
    const ran: string[] = []
    const onError = errorSpy()
    runSteps(
      [
        ['one', recording(ran, 'one')],
        [
          'two',
          async (): Promise<void> => {
            ran.push('two')
            await Promise.resolve()
          }
        ],
        ['three', recording(ran, 'three')]
      ],
      onError
    )
    expect(ran).toEqual(['one', 'two', 'three'])
    await Promise.resolve()
    expect(onError).not.toHaveBeenCalled()
  })

  it('reports what was thrown as it was thrown, an error or not', () => {
    const onError = errorSpy()
    runSteps([['odd', throwsText]], onError)
    expect(onError).toHaveBeenCalledWith('odd', 'plain text')
  })

  it('reports every failing step, each under its own name', () => {
    const onError = errorSpy()
    runSteps(
      [
        ['first', throwing('a')],
        ['second', throwing('b')]
      ],
      onError
    )
    expect(onError.mock.calls.map(([name]) => name)).toEqual(['first', 'second'])
  })

  it('calls catch on whatever a step returns as a method, so its own this holds', async () => {
    const onError = errorSpy()
    runSteps(
      [
        ['kept', (): Deferred => new Deferred(true, 'refused')],
        ['fine', (): Deferred => new Deferred(false)]
      ],
      onError
    )
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalledWith('kept', 'refused')
    })
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('ignores what a step returns when it has no catch', () => {
    const onError = errorSpy()
    runSteps([['plain', (): object => ({ done: true })]], onError)
    expect(onError).not.toHaveBeenCalled()
  })
})
