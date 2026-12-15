import { afterEach, describe, expect, it } from 'vitest'
import { KeepAlive, defineComponent, h, render } from 'vue'
import { clearToolOutput } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/clearToolOutput'
import { offerToolOutput } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/offerToolOutput'
import { toolOutput } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolOutput'

const OFFERING = defineComponent({
  props: { text: { type: String, required: true } },
  setup(props) {
    offerToolOutput(
      () => props.text,
      () => 'plaintext'
    )
    return (): ReturnType<typeof h> => h('div', props.text)
  }
})

const host = document.createElement('div')
const show = (text: string | null): void => {
  render(h(KeepAlive, null, [text === null ? null : h(OFFERING, { text, key: text })]), host)
}

afterEach(() => {
  render(null, host)
  clearToolOutput()
})

describe('a tool panel kept alive while another shows', () => {
  it('offers its own output again when it comes back, and none while it is away', () => {
    show('first')
    expect(toolOutput()?.text).toBe('first')
    show('second')
    expect(toolOutput()?.text).toBe('second')
    show('first')
    expect(toolOutput()?.text).toBe('first')
    show(null)
    expect(toolOutput()).toBeNull()
  })
})
