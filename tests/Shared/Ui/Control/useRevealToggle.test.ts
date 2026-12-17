import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useRevealToggle } from '../../../../src/Shared/Ui/Control/useRevealToggle'

function typedInput(typed: string): HTMLInputElement {
  const input = document.createElement('input')
  input.value = typed
  document.body.append(input)
  return input
}

describe('useRevealToggle', () => {
  it('flips the reveal each time it is called', async () => {
    let flips = 0
    const toggleReveal = useRevealToggle(ref(typedInput('secret')), () => {
      flips += 1
    })
    await toggleReveal()
    await toggleReveal()
    expect(flips).toBe(2)
  })

  it('puts the selection back where it was once the field has changed', async () => {
    const input = typedInput('correct horse')
    input.setSelectionRange(3, 7)
    const toggling = useRevealToggle(ref(input), () => undefined)()
    input.setSelectionRange(0, 0)
    await toggling
    expect([input.selectionStart, input.selectionEnd]).toEqual([3, 7])
  })

  it('fails loudly without its input', async () => {
    await expect(useRevealToggle(ref(null), () => undefined)()).rejects.toThrow(
      'the passphrase input is not there'
    )
  })
})
