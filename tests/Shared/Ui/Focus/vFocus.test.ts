import { type VNode, createApp, h, withDirectives } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { vFocus } from '../../../../src/Shared/Ui/Focus/vFocus'

const host = document.createElement('div')

afterEach(() => {
  host.remove()
})

function focusedAfterMounting(render: () => VNode | VNode[]): string | undefined {
  document.body.append(host)
  const app = createApp({ render })
  app.mount(host)
  const focused = document.activeElement?.id
  app.unmount()
  return focused
}

describe('an input carrying v-focus', () => {
  it('takes the focus as it appears', () => {
    expect(
      focusedAfterMounting(() => withDirectives(h('input', { id: 'focused' }), [[vFocus]]))
    ).toBe('focused')
  })

  it('leaves the focus alone when bound to false, so a list can pick its first field', () => {
    expect(
      focusedAfterMounting(() => [
        withDirectives(h('input', { id: 'first' }), [[vFocus, true]]),
        withDirectives(h('input', { id: 'second' }), [[vFocus, false]])
      ])
    ).toBe('first')
  })
})
