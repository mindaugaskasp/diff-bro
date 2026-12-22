import { t } from '../../../../Shared/Ui/Locale/t'
import { type KeptLibrary, libraryFrom } from '../../Domain/Library/libraryFrom'
import { KEPT_AS } from './keptAs'
import type { SnippetStorePorts } from './SnippetStorePorts'

// The library as its file holds it now.
export function keptLibrary({ persistence }: SnippetStorePorts): KeptLibrary {
  return libraryFrom(persistence.restore(KEPT_AS), t('snippetNotices.untitledSnippet'))
}
