import { describe, expect, it } from 'vitest'
import SnippetSecretMask from '../../../../../src/Modules/Snippets/Renderer/Secret/SnippetSecretMask.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

describe('SnippetSecretMask', () => {
  it('stands in for the contents with a fixed run of dots and a locked notice', () => {
    const mounted = mountComponent(SnippetSecretMask, {})
    expect(mounted.find('.sm-dots').textContent).toBe('************')
    expect(mounted.find('.sm-note').textContent).toBe('Hidden — copy it to use it.')
    expect(mounted.find('.sm-note svg.app-icon', SVGSVGElement).innerHTML).not.toBe('')
  })

  it('fills its pane unless asked to be compact', async () => {
    const mounted = mountComponent(SnippetSecretMask, {})
    expect(mounted.find('.secret-mask').classList.contains('compact')).toBe(false)
    await mounted.setProps({ isCompact: true })
    expect(mounted.find('.secret-mask').classList.contains('compact')).toBe(true)
  })
})
