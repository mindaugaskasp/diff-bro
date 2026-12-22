import type { Asking } from './Ports/Asking'
import type { Audience } from './Ports/Audience'
import type { SettingsStore } from './Ports/SettingsStore'

export interface RunPorts {
  readonly store: SettingsStore
  readonly asking: Pick<Asking, 'isFirstRunConfirmed'>
  readonly isSecretSnippet: (snippetId: string) => boolean
  readonly audienceOf: (caller: unknown) => Audience
  readonly translate: (key: string, named?: Readonly<Record<string, string>>) => string
}
