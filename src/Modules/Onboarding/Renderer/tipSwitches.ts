import { broughtBackTips } from '../Domain/Tip/broughtBackTips'
import type { OnboardingPorts } from './OnboardingPorts'
import type { OnboardingSelf, TipSwitches } from './OnboardingStore'

export function tipSwitches(ports: OnboardingPorts): TipSwitches & ThisType<OnboardingSelf> {
  return {
    setShowTips(isOn): void {
      this.tips = { ...this.tips, on: isOn !== false }
      if (!this.tips.on) Object.assign(this, { tipCard: null, tipDue: null })
      this.persist()
    },
    bringBackTips(): void {
      this.tips = broughtBackTips(this.tips)
      this.persist()
    },
    showTip(): void {
      const tip = this.tipOf(this.tipCard)
      this.tipCard = null
      if (!tip?.show) return
      ports.prepareTip(tip.show.prepare)
      this.tipShowMe = tip.id
    },
    endShowMe(): void {
      this.tipShowMe = null
    }
  }
}
