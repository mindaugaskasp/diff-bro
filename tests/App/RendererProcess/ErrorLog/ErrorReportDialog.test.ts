import { afterEach, describe, expect, it, vi } from 'vitest'
import ErrorReportDialog from '../../../../src/App/RendererProcess/ErrorLog/ErrorReportDialog.vue'
import { useErrorStore } from '../../../../src/App/RendererProcess/ErrorLog/useErrorStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

interface Asked {
  readonly copied: string[]
  readonly reported: unknown[]
  revealed: number
}

function mountDialog(logContent: string): {
  asked: Asked
  mounted: ReturnType<typeof mountComponent>
} {
  const asked: Asked = { copied: [], reported: [], revealed: 0 }
  const mounted = mountComponent(
    ErrorReportDialog,
    {},
    {
      api: {
        readLog: () => Promise.resolve({ path: '/logs/app.log', content: logContent }),
        copyText: (text: string) => {
          asked.copied.push(text)
          return Promise.resolve({ ok: true, value: null })
        },
        revealLog: () => {
          asked.revealed += 1
          return Promise.resolve()
        },
        reportIssue: (title?: unknown) => {
          asked.reported.push(title)
          return Promise.resolve()
        }
      }
    }
  )
  return { asked, mounted }
}

function buttonNamed(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === name
  )
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

afterEach(() => {
  vi.useRealTimers()
})

describe('ErrorReportDialog', () => {
  it('says where the error went, and nothing about where it did not', () => {
    const { mounted } = mountDialog('')
    expect(mounted.find('.dialog-note').textContent).toBe(
      'Diff Bro hit an unexpected error and wrote it to a log. If it keeps happening, please report it so it can be fixed: copy the log and paste it into the issue.'
    )
  })

  it('shows the last error and reports it by its message', async () => {
    const { asked, mounted } = mountDialog('')
    useErrorStore().lastError = { message: 'boom', when: 1 }
    await mounted.settle()
    expect(mounted.find('.err-msg').textContent).toBe('boom')
    buttonNamed('Report on GitHub').click()
    expect(asked.reported).toEqual(['boom'])
  })

  it('shows no message when nothing was caught, and reports with no title', async () => {
    const { asked, mounted } = mountDialog('')
    await mounted.settle()
    expect(mounted.findAll('.err-msg')).toEqual([])
    buttonNamed('Report on GitHub').click()
    expect(asked.reported).toEqual([undefined])
  })

  it('copies the log, says so, then goes back to the plain label', async () => {
    vi.useFakeTimers()
    const { asked, mounted } = mountDialog('line one')
    buttonNamed('Copy log').click()
    await mounted.settle()
    expect(asked.copied).toEqual(['line one'])
    expect(buttonNamed('Copied').textContent.trim()).toBe('Copied')
    vi.advanceTimersByTime(1500)
    await mounted.settle()
    expect(buttonNamed('Copy log').textContent.trim()).toBe('Copy log')
  })

  it('copies a placeholder for an empty log', async () => {
    const { asked, mounted } = mountDialog('')
    buttonNamed('Copy log').click()
    await mounted.settle()
    expect(asked.copied).toEqual(['(the log is empty)'])
  })

  it('reveals the log in its folder', () => {
    const { asked } = mountDialog('')
    buttonNamed('Reveal log').click()
    expect(asked.revealed).toBe(1)
  })

  it('dismisses through both the primary button and the close button', () => {
    const { mounted } = mountDialog('')
    const store = useErrorStore()
    store.visible = true
    buttonNamed('Dismiss').click()
    expect(store.visible).toBe(false)
    store.visible = true
    mounted.find('.dialog-close').click()
    expect(store.visible).toBe(false)
  })
})
