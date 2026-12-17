import type { ElectronApplication } from '@playwright/test'
import { expect, openSettingsPage, test } from '../../Support/fixtures.ts'
import { startPeer, stop } from '../../Support/lanPeers.ts'
import { boxOf } from '../../Support/boxOf.ts'

// Other instances may share the network (the container's own app), so assertions name the peer.
const listeningServers = (app: ElectronApplication): Promise<number> =>
  app.evaluate(() => {
    const activeOf: unknown = Reflect.get(process, '_getActiveHandles')
    if (typeof activeOf !== 'function') return 0
    const opened: unknown = Reflect.apply(activeOf, process, [])
    if (!Array.isArray(opened)) return 0
    return opened.filter(
      (open: unknown) =>
        typeof open === 'object' &&
        open !== null &&
        open.constructor.name === 'Server' &&
        Reflect.get(open, 'listening') === true
    ).length
  })

test('instances on the same network find each other, and off closes the port', async () => {
  const ana = await startPeer('Ana')
  const ben = await startPeer('Ben')
  try {
    const settings = await openSettingsPage(ana.page, 'Network')
    const people = settings.getByTestId('lan-people')
    await expect(people).toContainText(ben.name, { timeout: 20_000 })
    expect(await listeningServers(ben.app)).toBeGreaterThan(0)

    await ben.page.evaluate(() => window.api.updateSharing({ isEnabled: false }))
    await expect(settings.getByText(ben.name, { exact: true })).toHaveCount(0, { timeout: 20_000 })
    expect(await listeningServers(ben.app)).toBe(0)
  } finally {
    await stop(ana, ben)
  }
})

test('the Network page shows the name and the switches', async () => {
  const solo = await startPeer('Jonas’s MacBook Pro')
  try {
    const settings = await openSettingsPage(solo.page, 'Network')
    await expect(settings.getByTestId('lan-name')).toHaveValue(solo.name)
    const field = await boxOf(settings.getByTestId('lan-name'))
    const label = await boxOf(settings.getByText('Name others see', { exact: true }))
    expect(Math.abs(label.y + label.height / 2 - (field.y + field.height / 2))).toBeLessThan(2)
    expect(field.x).toBeGreaterThan(label.x + label.width)
    expect(field.width).toBeGreaterThan(300)
    await expect(settings.getByRole('checkbox', { name: 'Share on this network' })).toBeChecked()
    await expect(settings.locator('.network-settings').getByRole('checkbox')).toHaveCount(3)
    await settings.getByRole('checkbox', { name: 'Share on this network' }).uncheck()
    await expect(settings.locator('.network-settings').getByRole('checkbox')).toHaveCount(1)
    await expect(settings.locator('.network-settings .setting-note')).toHaveCount(1)
    await expect(settings.getByTestId('lan-name')).toHaveCount(0)
    await expect(settings.getByText('People on this network')).toHaveCount(0)

    await settings.getByRole('checkbox', { name: 'Share on this network' }).check()
    await expect(settings.getByRole('checkbox', { name: 'Show me to others' })).toBeEnabled()
    await expect(settings.getByTestId('lan-name')).toHaveValue(solo.name)
  } finally {
    await stop(solo)
  }
})

test('a key reset while sharing is announced under the new key, without a restart', async () => {
  const ana = await startPeer('Ana')
  const ben = await startPeer('Ben')
  try {
    const peerFingerprints = async (): Promise<string[]> => {
      const state = await ben.page.evaluate(() => window.api.sharingState({}))
      return state.ok ? state.value.peers.map((peer) => peer.fp) : []
    }
    const seesAna = (fingerprint: string): Promise<void> =>
      expect.poll(peerFingerprints, { timeout: 20_000 }).toContain(fingerprint)
    const before = await ana.page.evaluate(() => window.api.sharingState({}))
    expect(before.ok ? before.value.peers : undefined).toBeDefined()
    const rotated = await ana.page.evaluate(() => window.api.rotateKey({}))
    if (!rotated.ok) throw new Error('the key did not rotate')
    await seesAna(rotated.value.fingerprint)
  } finally {
    await stop(ana, ben)
  }
})
