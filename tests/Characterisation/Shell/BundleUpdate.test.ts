import { afterEach, describe, expect, it } from 'vitest'
import { openWindow } from './fakeWindow'
import {
  type Launch,
  type Startup,
  closeStartup,
  focusApp,
  launchStartup,
  putBundleVersion,
  removeBundleVersion,
  sentOn
} from './startupSubject'

afterEach(closeStartup)

async function watching(launch: Launch = {}): Promise<Startup> {
  const startup = await launchStartup(launch)
  startup.watchForBundleUpdate()
  return startup
}

describe('the notice of an updated bundle', () => {
  it.each(['linux', 'win32'])('watches nothing on %s', async (platform) => {
    const startup = await watching({ platform })
    expect(startup.electron.app.calls).toEqual([])
  })

  it('watches nothing in a dev run on macOS', async () => {
    const startup = await watching({ isPackaged: false })
    expect(startup.electron.app.calls).toEqual([])
  })

  it('watches for the app coming to the front, packaged on macOS', async () => {
    const startup = await watching()
    expect(startup.electron.app.calls).toEqual(['on browser-window-focus'])
  })

  it('says nothing while the bundle on disk is the running version', async () => {
    const startup = await watching()
    const made = openWindow({})
    putBundleVersion(startup, '9.9.9')
    focusApp(startup)
    expect(sentOn(made, 'app:updated')).toEqual([])
  })

  it('says nothing while the bundle cannot be read', async () => {
    const startup = await watching()
    const made = openWindow({})
    removeBundleVersion(startup)
    focusApp(startup)
    putBundleVersion(startup, 'not a version')
    focusApp(startup)
    expect(sentOn(made, 'app:updated')).toEqual([])
  })

  it('tells every window the new version once, on the focus after the swap', async () => {
    const startup = await watching()
    const first = openWindow({})
    const second = openWindow({})
    putBundleVersion(startup, '10.0.0')
    focusApp(startup)
    focusApp(startup)
    expect(sentOn(first, 'app:updated')).toEqual([['10.0.0']])
    expect(sentOn(second, 'app:updated')).toEqual([['10.0.0']])
  })

  it('tells again of a later version, and nothing of a swap back to the running one', async () => {
    const startup = await watching()
    const made = openWindow({})
    putBundleVersion(startup, '10.0.0')
    focusApp(startup)
    putBundleVersion(startup, '9.9.9')
    focusApp(startup)
    putBundleVersion(startup, '10.1.0')
    focusApp(startup)
    expect(sentOn(made, 'app:updated')).toEqual([['10.0.0'], ['10.1.0']])
  })
})
