import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useSnippetFindKeys } from '../../../../../src/Modules/Snippets/renderer'
import { mountedIn } from '../../../../Shared/Ui/mountedIn'

describe('the find keys of a snippet document that went away', () => {
  it('stop with it', () => {
    const openFind = vi.fn()
    const shown = document.createElement('div')
    Object.defineProperty(shown, 'offsetParent', { ['value']: document.body })
    const { unmount } = mountedIn(() =>
      useSnippetFindKeys({ root: ref(shown), editing: ref(false), openFind, isMac: false })
    )
    unmount()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', ctrlKey: true }))
    expect(openFind).not.toHaveBeenCalled()
  })
})
