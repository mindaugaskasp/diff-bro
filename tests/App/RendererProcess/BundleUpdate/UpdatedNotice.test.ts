import { afterEach, describe, expect, it } from 'vitest'
import UpdatedNotice from '../../../../src/App/RendererProcess/BundleUpdate/UpdatedNotice.vue'
import { appUpdateNews } from '../../../../src/Modules/Tabs/renderer'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Told = (version: string) => void

afterEach(() => {
  appUpdateNews.version.value = null
})

describe('UpdatedNotice', () => {
  it('tells of the build main says replaced this one, and restarts into it through main', async () => {
    const listeners: Told[] = []
    let relaunches = 0
    const mounted = mountComponent(
      UpdatedNotice,
      {},
      {
        api: {
          onAppUpdated: (listener) => {
            listeners.push(listener)
            return (): void => undefined
          },
          relaunch: (): Promise<unknown> => {
            relaunches += 1
            return Promise.resolve(null)
          }
        }
      }
    )
    for (const listener of listeners) listener('2.4.0')
    await mounted.settle()
    expect(mounted.find('.un-text').textContent).toContain('2.4.0')
    mounted.find('.update-notice .btn').click()
    await mounted.settle()
    expect(relaunches).toBe(1)
  })
})
