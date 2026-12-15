import { createApp, h, withDirectives } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { vFocus } from '../../../../src/Shared/Ui/Focus/vFocus'

const host = document.createElement('div')

afterEach(() => {
  host.remove()
})

describe('an input carrying v-focus', () => {
  it('takes the focus as it appears', () => {
    document.body.append(host)
    const app = createApp({
      render: () => withDirectives(h('input', { id: 'focused' }), [[vFocus]])
    })
    app.mount(host)
    expect(document.activeElement?.id).toBe('focused')
    app.unmount()
  })
})
