import { describe, expect, it } from 'vitest'
import { copyTextRoute } from '../../../../src/Modules/Clipboard/Infrastructure/copyTextRoute'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'

const MEBIBYTE = 1024 * 1024

function routeOver(): { answer: (request: unknown) => Promise<unknown>; put: string[] } {
  const put: string[] = []
  const { answer } = copyTextRoute({
    text: () => Promise.resolve(''),
    putText: (text): Promise<void> => {
      put.push(text)
      return Promise.resolve()
    },
    putFlavours: () => Promise.resolve()
  })
  return { answer, put }
}

describe('copyTextRoute', () => {
  it('refuses text whose bytes pass the cap though its characters do not', async () => {
    const { answer, put } = routeOver()
    await expect(answer({ text: 'é'.repeat(5 * MEBIBYTE + 1) })).resolves.toEqual(err('too-large'))
    expect(put).toEqual([])
  })

  it('refuses a request that is not text before it is measured', async () => {
    const { answer, put } = routeOver()
    await expect(answer({ text: 42 })).rejects.toThrow()
    await expect(answer({})).rejects.toThrow()
    expect(put).toEqual([])
  })

  it('puts text of exactly the cap on the pasteboard', async () => {
    const { answer, put } = routeOver()
    await expect(answer({ text: 'é'.repeat(5 * MEBIBYTE) })).resolves.toEqual(ok(null))
    expect(put).toHaveLength(1)
  })
})
