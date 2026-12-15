import { afterEach, describe, expect, it, vi } from 'vitest'
import SingleFileView from '../../../../src/App/RendererProcess/Comparison/SingleFileView.vue'
import { monaco, resetMonaco } from '../../../Characterisation/Editor/fakeMonaco'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

vi.mock('monaco-editor', async (importOriginal) => {
  const fake = await import('../../../Characterisation/Editor/fakeMonaco')
  return fake.monacoModule(await importOriginal())
})

afterEach(resetMonaco)

const shownFile = (): { text: string; language: string } => {
  const model = monaco.editors.at(-1)?.model
  return { text: model?.text ?? '', language: model?.language ?? '' }
}

describe('SingleFileView', () => {
  it('shows the loaded file read-only, in its language', async () => {
    const mounted = mountComponent(SingleFileView, {
      comparable: { text: 'a: 1', language: 'yaml' }
    })
    await mounted.settle()
    expect(shownFile()).toEqual({ text: 'a: 1', language: 'yaml' })
    expect(monaco.editors.at(-1)?.options['readOnly']).toBe(true)
  })

  it('follows a file loaded in its place', async () => {
    const mounted = mountComponent(SingleFileView, {
      comparable: { text: 'a: 1', language: 'yaml' }
    })
    await mounted.settle()
    await mounted.setProps({ comparable: { text: '{}', language: 'json' } })
    await mounted.settle()
    expect(shownFile()).toEqual({ text: '{}', language: 'json' })
  })
})
