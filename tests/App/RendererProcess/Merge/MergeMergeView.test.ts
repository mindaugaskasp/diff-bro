import { describe, expect, it, vi } from 'vitest'
import MergeMergeView from '../../../../src/App/RendererProcess/Merge/MergeMergeView.vue'
import { useMergeStore } from '../../../../src/App/RendererProcess/Merge/useMergeStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const made: { readonly texts: string[]; readonly ignore: () => void } = vi.hoisted(() => ({
  texts: [],
  ignore: (): void => undefined
}))

// An editor with only what a merge pane asks of one.
vi.mock('monaco-editor', async (importOriginal) => {
  const stub: Record<string, unknown> = await importOriginal()
  const { ignore } = made
  const paneEditor = (_element: HTMLElement, options: { ['value']: string }): object => {
    made.texts.push(options.value)
    let text = options.value
    return {
      onDidScrollChange: ignore,
      onDidChangeModelContent: ignore,
      ['getTopForLineNumber']: (): number => 0,
      ['getLayoutInfo']: (): { height: number } => ({ height: 0 }),
      ['getScrollTop']: (): number => 0,
      setScrollTop: ignore,
      updateOptions: ignore,
      ['getModel']: (): null => null,
      ['getValue']: (): string => text,
      setValue: (next: string): void => {
        text = next
      },
      dispose: ignore
    }
  }
  const namespace: unknown = stub['editor']
  const editor = typeof namespace === 'object' ? { ...namespace, create: paneEditor } : {}
  return { ...stub, editor }
})

describe('MergeMergeView', () => {
  it('opens the app’s merge in three panes and cancels it through main', async () => {
    const cancelled: unknown[] = []
    const mounted = mountComponent(
      MergeMergeView,
      {},
      {
        api: {
          cancelMerge: (request) => {
            cancelled.push(request)
            return Promise.resolve({ ok: true, value: null })
          }
        }
      }
    )
    useMergeStore().fileName = 'config.yaml'
    await mounted.settle()
    expect(mounted.find('.merge-file').textContent).toBe('config.yaml')
    expect(made.texts).toHaveLength(3)
    mounted.find('.merge-end .btn:not(.btn-primary)').click()
    await mounted.settle()
    expect(cancelled).toEqual([{}])
  })
})
