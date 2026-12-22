import { envelopeOf } from '../../Domain/Session/envelopeOf'
import { SESSION_AAD } from '../../Domain/Session/sessionAad'
import { sessionOf } from '../../Domain/Session/sessionOf'
import { tabFromStored } from '../../Domain/Session/tabFromStored'
import { showTab } from '../Switching/showTab'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { SessionActions } from '../Store/SessionActions'

type Reads = Pick<SessionActions, 'restoreSession'>

// The tabs of the last session take the place of the blank one, before
// the window takes anything else: nothing brought back can land on a
// comparison the reader has asked for since.
function reopenTabs(...[self, ports, text]: [TabsSelf, TabsPorts, string | null]): number {
  const session = sessionOf(text)
  if (!session) return 0
  Object.assign(self, { tabs: session.tabs.map((stored) => tabFromStored(stored)) })
  const front = self.tabs[session.tabs.findIndex((stored) => stored.active)] ?? self.tabs[0]
  if (front) showTab(self, ports, front)
  return session.tabs.length
}

export function sessionReads(ports: TabsPorts): Reads & ThisType<TabsSelf> {
  return {
    async restoreSession(): Promise<number> {
      if (!ports.settings.shouldRestoreSession()) return 0
      const box = envelopeOf(ports.storage.storedText())
      // No key is not no session: what is stored is kept for a launch
      // where the key can be had, and is not written over meanwhile.
      const opened = box ? await ports.vault.open(box, SESSION_AAD) : { text: null }
      if (!opened) return 0
      this.isSessionRead = true
      return reopenTabs(this, ports, opened.text)
    }
  }
}
