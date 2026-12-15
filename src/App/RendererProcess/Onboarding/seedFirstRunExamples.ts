import { useSettingsStore } from '../Settings/useSettingsStore'
import { useSnippetStore } from '../Snippets/useSnippetStore'

// A profile an older version already seeded never gains the newer
// examples; with the vault's key not ready, it tries again next launch.
export async function seedFirstRunExamples(): Promise<void> {
  const settings = useSettingsStore()
  const snippets = useSnippetStore()
  if (settings.examplesSeeded) return
  if (snippets.entries.length === 0 && !(await snippets.seedExamples()).ok) return
  settings.markExamplesSeeded()
}
