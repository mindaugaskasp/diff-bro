// The session is the LAN module's; the parts of sharing that are still here
// speak of settings by the names the settings file has always had.
import { lanSession } from '../../Modules/LAN/index'

const OWN_KEYS = ['isEnabled', 'isVisible']
const toModule = (s) => ({ ...s, isEnabled: s.enabled, isVisible: s.visible })
const toLegacy = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => !OWN_KEYS.includes(k)))

export function createLan({ settings, selfFp, onChange, log, now }) {
  const session = lanSession({ settings: toModule(settings), selfFp, onChange, log, now })
  return {
    ...session,
    apply: (next) => session.apply(toModule(next)),
    settings: () => toLegacy(session.settings())
  }
}
