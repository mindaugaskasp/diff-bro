import { describe, expect, it } from 'vitest'
import TipCopy from '../../../../../src/Modules/Onboarding/Renderer/Components/TipCopy.vue'
import { TIPS } from '../../../../../src/Modules/Onboarding/Domain/Tip/tips'
import type { Tip } from '../../../../../src/Modules/Onboarding/Domain/Tip/Tip'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

function tipNamed(id: string): Tip {
  const tip = TIPS.find((candidate) => candidate.id === id)
  if (!tip) throw new Error(`no tip ${id}`)
  return tip
}

const copyOf = (id: string, keys: readonly string[] = []): HTMLElement =>
  mountComponent(TipCopy, { tip: tipNamed(id), keys }).find('p.tip-body')

const kbdsIn = (copy: HTMLElement): string[] =>
  [...copy.querySelectorAll('kbd')].map((key) => key.textContent)

describe('TipCopy', () => {
  it('shows the # to type as a key', () => {
    const copy = copyOf('hash-scope-search')
    expect(kbdsIn(copy)).toEqual(['#'])
    expect(copy.textContent).toContain('Start a sidebar search with #')
  })

  it('names the colour menu in bold', () => {
    expect(copyOf('snippet-colour').querySelector('strong')?.textContent).toBe('Colour')
  })

  it('shows each placeholder as a chip in its braces', () => {
    const copy = copyOf('name-placeholders')
    expect(kbdsIn(copy)).toEqual(['{{today}}', '{{now}}', '{{week}}', '{{weekday}}'])
    expect([...copy.querySelectorAll('.tip-token')]).toHaveLength(4)
  })

  it('shows the shortcut it speaks of, key by key', () => {
    expect(kbdsIn(copyOf('quick-look-tools', ['⌘', '⇧', 'Space']))).toEqual(['⌘', '⇧', 'Space'])
  })

  it('draws the more icon, named, and the Repair action in bold', () => {
    const copy = copyOf('mermaid-repair')
    expect(copy.querySelector('svg.tip-more')?.getAttribute('aria-label')).toBe(
      'More snippet actions'
    )
    expect(copy.querySelector('strong')?.textContent).toBe('Repair')
  })
})
