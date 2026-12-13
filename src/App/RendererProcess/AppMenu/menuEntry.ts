import { t } from '../../../Shared/Ui/Locale/t'
import type { AppMenuEntry, Dispatch } from './AppMenuEntry'

interface Asked {
  readonly key: string
  readonly action: string
  readonly keys?: string
}

// An entry that runs one registry action, labelled from the catalogue.
export function menuEntry(dispatch: Dispatch, asked: Asked): AppMenuEntry {
  const run = (): void => {
    dispatch(asked.action)
  }
  return asked.keys === undefined
    ? { label: t(asked.key), run }
    : { label: t(asked.key), keys: asked.keys, run }
}
