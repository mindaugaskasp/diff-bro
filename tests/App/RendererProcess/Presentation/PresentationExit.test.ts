import { describe, expect, it } from 'vitest'
import PresentationExit from '../../../../src/App/RendererProcess/Presentation/PresentationExit.vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

describe('PresentationExit', () => {
  it('leaves presentation mode', () => {
    const mounted = mountComponent(PresentationExit, {})
    useUiStore().presenting = true
    mounted.find('.present-exit').click()
    expect(useUiStore().presenting).toBe(false)
  })
})
