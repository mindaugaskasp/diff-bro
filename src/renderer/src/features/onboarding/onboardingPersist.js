import { loadPersistedJson, savePersisted } from '../../persist'
import { useSnippetStore } from '../../../../App/Renderer/useSnippetStore'
import { useVaultStore } from '../../../../App/Renderer/useVaultStore'
import {
  localDay,
  onboardingOf,
  storedOnboarding,
  tipsOf
} from '../../../../Modules/Onboarding/renderer'
import { EXAMPLE_TAG } from '../../../../Modules/Snippets/renderer'

const KEY = 'onboarding'

export function readProgress() {
  const library = {
    diffs: useVaultStore().entries.length,
    snippets: useSnippetStore().entries,
    exampleTag: EXAMPLE_TAG
  }
  const stored = loadPersistedJson(KEY, null)
  const state = onboardingOf(stored, library)
  const fresh = state.offer && !state.current
  const tips = tipsOf(state.current ? stored.tips : null, fresh ? localDay(new Date()) : null)
  return { ...state, tips }
}

/** @param {import('../../types').OnboardingState} state */
export function saveProgress(state) {
  savePersisted(KEY, JSON.stringify(storedOnboarding(state)))
}

export const appVersion = () => window.api?.appVersion ?? '0.0.0'
