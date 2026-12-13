import { describe, expect, it } from 'vitest'
import { useBusy } from '../../../../src/Modules/Settings/Renderer/useBusy'

describe('a pane waiting on main', () => {
  it('is busy while the work runs and free after it', async () => {
    const { isBusy, whileBusy } = useBusy()
    const seen: boolean[] = []
    await whileBusy(async () => {
      seen.push(isBusy.value)
      await Promise.resolve()
    })
    expect(seen).toEqual([true])
    expect(isBusy.value).toBe(false)
  })

  it('is free again when the work throws', async () => {
    const { isBusy, whileBusy } = useBusy()
    await expect(whileBusy(async () => Promise.reject(new Error('refused')))).rejects.toThrow(
      'refused'
    )
    expect(isBusy.value).toBe(false)
  })
})
