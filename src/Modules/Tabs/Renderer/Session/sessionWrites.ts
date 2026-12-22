import { EMPTY_ENVELOPE } from '../../Domain/Session/emptyEnvelope'
import { packSession } from '../../Domain/Session/packSession'
import { SESSION_AAD } from '../../Domain/Session/sessionAad'
import { SESSION_VERSION } from '../../Domain/Session/sessionVersion'
import { droppedTabsText } from './droppedTabsText'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { SessionActions } from '../Store/SessionActions'

// Said when the number changes, and not on each write.
function reportDropped(...[self, ports, count]: [TabsSelf, TabsPorts, number]): void {
  if (count === self.sessionDropped) return
  Object.assign(self, { sessionDropped: count })
  if (count > 0) ports.notify(droppedTabsText(count))
}

// The open tabs, kept so that closing the app loses nothing: sealed with
// the vault's key, for they are what was being read.
type Writes = Pick<SessionActions, 'saveSession' | 'setRestoreSession'>

export function sessionWrites(ports: TabsPorts): Writes & ThisType<TabsSelf> {
  return {
    async saveSession(): Promise<void> {
      // Nothing is written before the stored session has been read back:
      // a file dropped in that moment once replaced every other tab.
      if (!ports.settings.shouldRestoreSession() || !this.isSessionRead) return
      const packed = packSession(this.tabs, this.activeId, this.liveDocument)
      if (!packed) {
        ports.storage.store(EMPTY_ENVELOPE)
        return
      }
      reportDropped(this, ports, packed.dropped)
      const box = await ports.vault.seal(JSON.stringify(packed), SESSION_AAD)
      if (!box) return
      ports.storage.store(JSON.stringify({ version: SESSION_VERSION, iv: box.iv, data: box.data }))
    },
    setRestoreSession(isOn): void {
      ports.settings.setRestoreSession(isOn)
      if (!isOn) ports.storage.store(EMPTY_ENVELOPE)
    }
  }
}
