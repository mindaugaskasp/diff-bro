import { afterEach, describe, expect, it } from 'vitest'
import AppUpdatedNotice from '../../../../../src/Modules/Tabs/Renderer/Components/AppUpdatedNotice.vue'
import { appUpdateNews } from '../../../../../src/Modules/Tabs/Renderer/Update/appUpdateNews'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { pairOf, tabsStoreOver } from './tabsStoreOver'

interface Relaunch {
  readonly relaunch: () => Promise<unknown>
  readonly asked: string[]
}

function relaunchCounted(): Relaunch {
  const asked: string[] = []
  return {
    asked,
    relaunch: async (): Promise<unknown> => {
      asked.push('relaunch')
      return Promise.resolve()
    }
  }
}

const tellUpdated = (version: string): void => {
  appUpdateNews.listen((listener) => {
    listener(version)
  })
}

afterEach(() => {
  appUpdateNews.version.value = null
  appUpdateNews.isBlocked.value = false
})

describe('AppUpdatedNotice', () => {
  it('shows nothing until main says a newer build is in', async () => {
    const { store } = tabsStoreOver()
    const notice = mountComponent(AppUpdatedNotice, { store, relaunch: relaunchCounted().relaunch })
    expect(notice.findAll('.update-notice')).toHaveLength(0)
    tellUpdated('1.2.3')
    await notice.settle()
    expect(notice.find('.un-text').textContent.trim()).toBe('Diff Bro was updated to v1.2.3')
  })

  it('keeps the session and restarts into the new build', async () => {
    const desk = tabsStoreOver()
    await desk.store.restoreSession()
    desk.store.open(pairOf('a.txt', 'b.txt'))
    tellUpdated('1.2.3')
    const relaunch = relaunchCounted()
    const notice = mountComponent(AppUpdatedNotice, {
      store: desk.store,
      relaunch: relaunch.relaunch
    })
    notice.find('button.btn').click()
    await notice.settle()
    expect(relaunch.asked).toEqual(['relaunch'])
    expect(desk.stored.text).not.toBeNull()
  })

  it('puts an unsaved snippet in front and waits rather than restart over it', async () => {
    const { store } = tabsStoreOver()
    const snippet = String(store.openSnippet({ id: null }, 'notes'))
    store.setSnippetMeta(snippet, { dirty: true })
    store.open(pairOf('a.txt', 'b.txt'))
    tellUpdated('1.2.3')
    const relaunch = relaunchCounted()
    const notice = mountComponent(AppUpdatedNotice, { store, relaunch: relaunch.relaunch })
    notice.find('button.btn').click()
    await notice.settle()
    expect(relaunch.asked).toEqual([])
    expect(store.activeId).toBe(snippet)
    expect(notice.find('.un-text').textContent.trim()).toBe('Save or discard this snippet first')
  })

  it('goes away when dismissed, and forgets it was blocked', async () => {
    const { store } = tabsStoreOver()
    tellUpdated('1.2.3')
    appUpdateNews.isBlocked.value = true
    const notice = mountComponent(AppUpdatedNotice, { store, relaunch: relaunchCounted().relaunch })
    const dismiss = notice.find('button.un-x')
    expect(dismiss.getAttribute('aria-label')).toBe('Dismiss the update notice')
    dismiss.click()
    await notice.settle()
    expect([appUpdateNews.version.value, appUpdateNews.isBlocked.value]).toEqual([null, false])
  })
})
