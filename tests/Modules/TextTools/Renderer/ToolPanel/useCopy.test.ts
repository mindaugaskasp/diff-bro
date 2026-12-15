import { describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { type Copy, useCopy } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/useCopy'

interface Clipboard {
  readonly copy: Copy
  readonly written: string[]
}

function clipboardAnswering(isAccepted: boolean): Clipboard {
  const written: string[] = []
  const scope = effectScope()
  const copy = scope.run(() =>
    useCopy((text) => {
      written.push(text)
      return Promise.resolve({ ok: isAccepted })
    })
  )
  if (!copy) throw new Error('the scope did not run')
  return { copy, written }
}

describe('copying from a tool panel', () => {
  it('writes the text through the port and shows the tick', async () => {
    const { copy, written } = clipboardAnswering(true)
    await copy.copy('digest')
    expect(written).toEqual(['digest'])
    expect(copy.copied.value).toBe(true)
  })

  it('marks the tick so a panel can tell which button was pressed', async () => {
    const { copy } = clipboardAnswering(true)
    await copy.copy('digest', 'sha256')
    expect(copy.copied.value).toBe('sha256')
    await copy.copyMarked('1970-01-01')
    expect(copy.copied.value).toBe('1970-01-01')
  })

  it('never asks the port to copy nothing', async () => {
    const { copy, written } = clipboardAnswering(true)
    await copy.copy('')
    await copy.copyMarked('')
    expect(written).toEqual([])
    expect(copy.copied.value).toBe(false)
  })

  it('shows no tick when the write was refused', async () => {
    const { copy, written } = clipboardAnswering(false)
    await copy.copy('digest')
    expect(written).toEqual(['digest'])
    expect(copy.copied.value).toBe(false)
  })
})
