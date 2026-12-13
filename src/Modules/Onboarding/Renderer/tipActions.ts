import { isTipDue } from '../Domain/isTipDue'
import { knewTip } from '../Domain/knewTip'
import { localDay } from '../Domain/localDay'
import { presentedTips } from '../Domain/presentedTips'
import type { OnboardingSelf, TipActions } from './OnboardingStore'

export function tipActions(): TipActions & ThisType<OnboardingSelf> {
  return {
    today: () => localDay(new Date()),
    noteFront(day): void {
      if (this.tipCard === null && isTipDue(this.tips, day) && this.tipQueue.length > 0)
        this.tipDue = day
    },
    presentTip(): void {
      const [id] = this.tipQueue
      if (id !== undefined) this.tips = presentedTips(this.tips, id, this.tipDue)
      this.tipCard = id ?? null
      this.tipDue = null
      this.persist()
    },
    closeTip(): void {
      this.tipCard = null
    },
    knowTip(): void {
      if (this.tipCard !== null) this.tips = knewTip(this.tips, this.tipCard)
      this.tipCard = null
      this.persist()
    }
  }
}
