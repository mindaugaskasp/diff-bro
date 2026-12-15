import { describe, expect, it } from 'vitest'
import LanguagesSettings from '../../../../src/Modules/Runner/Renderer/LanguagesSettings.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { runnerHarness } from './runnerHarness'

describe('LanguagesSettings', () => {
  it('asks main what is enabled, and lists the languages in the order the editor offers them', async () => {
    const harness = runnerHarness()
    const { findAll, find, settle } = mountComponent(
      LanguagesSettings,
      { store: harness.store },
      { pinia: harness.pinia }
    )
    await settle()
    expect(find('.languages h4').textContent).toBe('Languages')
    expect(
      findAll('.lang-row').map((row) => row.querySelector('label')?.textContent.trim())
    ).toEqual(['Python', 'curl', 'PHP'])
    expect(findAll('.lang-row').map((row) => row.classList.contains('is-off'))).toEqual([
      false,
      true,
      true
    ])
  })
})
