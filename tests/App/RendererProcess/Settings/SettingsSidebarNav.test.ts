import { describe, expect, it } from 'vitest'
import SettingsSidebarNav from '../../../../src/App/RendererProcess/Settings/SettingsSidebarNav.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

interface Summary {
  readonly id: string
  readonly kind: string
  readonly createdAt: number
  readonly expiresAt: number
  readonly name: string
  readonly note: string
  readonly language: string | null
  readonly tags: string[]
}

const proposal = (id: string, kind: string): Summary => ({
  id,
  kind,
  createdAt: 1,
  expiresAt: 2,
  name: id,
  note: '',
  language: null,
  tags: []
})

const INBOX = [
  proposal('one', 'snippet'),
  proposal('two', 'snippet'),
  proposal('three', 'comparison')
]

function mountNav(): ReturnType<typeof mountComponent> {
  return mountComponent(
    SettingsSidebarNav,
    {},
    {
      api: {
        inboxList: () => Promise.resolve({ ok: true, value: INBOX }),
        onInboxChanged: (): void => undefined
      }
    }
  )
}

const badgeOf = (place: string): string | null =>
  document.body.querySelector(`[data-value="${place}"] .seg-badge`)?.textContent ?? null

describe('SettingsSidebarNav', () => {
  it('counts the proposals waiting in Snippets and in Diffs', async () => {
    const mounted = mountNav()
    await mounted.settle()
    expect(badgeOf('snippets')).toBe('2')
    expect(badgeOf('diffs')).toBe('1')
    expect(badgeOf('home')).toBeNull()
  })

  it('opens the place that is picked', async () => {
    const mounted = mountNav()
    await mounted.settle()
    mounted.find('[data-value="keys"]').click()
    await mounted.settle()
    expect(mounted.find('[data-value="keys"]').getAttribute('aria-pressed')).toBe('true')
  })
})
