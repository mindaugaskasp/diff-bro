import { captureTab } from './captureTab'
import { showTab } from './showTab'
import type { TabsPorts } from '../Store/TabsPorts'
import type { TabsSelf } from '../Store/TabsStore'
import type { SwitchActions } from '../Store/SwitchActions'

type Switching = Pick<SwitchActions, 'activate' | 'step'>

export function switchActions(ports: TabsPorts): Switching & ThisType<TabsSelf> {
  return {
    activate(id): void {
      const next = this.tabs.find((tab) => tab.id === id)
      if (!next || id === this.activeId) return
      captureTab(this, ports)
      showTab(this, ports, next)
    },
    step(delta): void {
      const count = this.tabs.length
      const place = this.tabs.findIndex((tab) => tab.id === this.activeId)
      const next = this.tabs[(place + delta + count) % count]
      if (next) this.activate(next.id)
    }
  }
}
