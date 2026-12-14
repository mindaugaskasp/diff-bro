import { describe, expect, it } from 'vitest'
import SidebarNotice from '../../../../src/Shared/Ui/Sidebar/SidebarNotice.vue'
import { mountComponent } from '../mountComponent'

describe('SidebarNotice', () => {
  it('announces a notice politely', () => {
    const notice = mountComponent(SidebarNotice, { notice: 'Copied' }).find('p.sidebar-notice')
    expect(notice.textContent.trim()).toBe('Copied')
    expect(notice.getAttribute('role')).toBe('status')
    expect(notice.getAttribute('aria-live')).toBe('polite')
  })

  it('draws nothing while there is no notice', () => {
    const mounted = mountComponent(SidebarNotice, { notice: '' })
    expect(mounted.findAll('p.sidebar-notice')).toEqual([])
  })
})
