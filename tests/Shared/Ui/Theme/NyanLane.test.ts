import { afterEach, describe, expect, it, vi } from 'vitest'
import NyanLane from '../../../../src/Shared/Ui/Theme/NyanLane.vue'
import { NYAN_CATS } from '../../../../src/Shared/Ui/Theme/nyanCats'
import { mountComponent } from '../mountComponent'

afterEach(() => {
  vi.restoreAllMocks()
})

type Mounted = ReturnType<typeof mountComponent<typeof NyanLane>>

const catShown = (mounted: Mounted): number =>
  NYAN_CATS.indexOf(mounted.find('img.nyan-body', HTMLImageElement).getAttribute('src') ?? '')

async function catAfterPass(
  mounted: Mounted,
  animationName: string,
  roll: number
): Promise<number> {
  vi.spyOn(Math, 'random').mockReturnValue(roll)
  const pass = new Event('animationiteration')
  Object.defineProperty(pass, 'animationName', { ['value']: animationName })
  mounted.find('.flyer').dispatchEvent(pass)
  await mounted.settle()
  return catShown(mounted)
}

describe('NyanLane', () => {
  it('starts on a cat picked at random', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99)
    expect(catShown(mountComponent(NyanLane, {}))).toBe(NYAN_CATS.length - 1)
  })

  it('swaps to another cat on every pass, never the same twice running', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const mounted = mountComponent(NyanLane, {})
    const seen = [catShown(mounted)]
    for (const roll of [0, 0.99, 0.5, 0, 0.99])
      seen.push(await catAfterPass(mounted, 'nyan-fly-x1', roll))
    expect(seen).toEqual([0, 1, 0, 2, 3, 2])
  })

  it('keeps its cat through any other animation', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const mounted = mountComponent(NyanLane, {})
    expect(await catAfterPass(mounted, 'rainbow-wave', 0.99)).toBe(0)
  })
})
