import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { onboardingShell } from '../../../../src/App/RendererProcess/Onboarding/onboardingShell'
import { useOnboardingStore } from '../../../../src/App/RendererProcess/Onboarding/useOnboardingStore'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { watchSearch } from '../../../../src/App/RendererProcess/Onboarding/watchSearch'

afterEach(() => {
  Reflect.deleteProperty(window, 'api')
})

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

describe('a find of the sample that no longer holds', () => {
  it('moves nothing on', async () => {
    const tour = useOnboardingStore()
    Reflect.set(window, 'api', {
      sealText: async ({ plaintext }: { plaintext: string }) =>
        Promise.resolve({ ok: true, value: { iv: 'iv', data: plaintext } })
    })
    useTabsStore().init()
    await useDiffStore().dropFiles([
      { name: 'a.json', path: null, content: '{}' },
      { name: 'b.json', path: null, content: '[]' }
    ])
    tour.sampleEntryId = await useVaultStore().save('config pair', 1, useDiffStore().snapshot(), [])
    const scope = effectScope()
    scope.run(() => {
      watchSearch(tour)
    })
    onboardingShell().sidebarQuery = 'conf'
    await nextTick()
    tour.start('core')
    onboardingShell().sidebarQuery = ''
    await nextTick()
    expect([tour.isRunning, tour.step?.id]).toEqual([true, 'drop'])
    scope.stop()
  })
})
