import { activeLocale } from '../../../Shared/Ui/Locale/activeLocale'
import { setLocale } from '../../../Shared/Ui/Locale/setLocale'
import { bridgeFunction } from '../WindowApi/bridgeFunction'
import type { DraftSnapshot } from './DraftSnapshot'
import type { DraftStores } from './draftStores'
import { releaseWrites } from '../Persistence/releaseWrites'

// Puts every drafted value back, re-applies what shows at once (the theme,
// the language), then rewrites the files so state outside the draft is kept.
export function restoreDraft(stores: DraftStores, was: DraftSnapshot, locale: string): void {
  const { settings, font, email, tour, shell } = stores
  settings.$patch(was.settings)
  font.$patch(was.font)
  email.$patch(was.email)
  tour.$patch({ offerTours: was.offerTours, tips: { ...tour.tips, on: was.showTips } })
  shell.$patch({ diffZoom: was.zoom })
  settings.resolveActiveTheme()
  if (activeLocale() !== locale) {
    setLocale(locale)
    bridgeFunction('setLocale')?.(locale)
  }
  releaseWrites(false)
  settings.persist()
  tour.persist()
}
