import type { ComparisonSelf, PromptActions } from '../ComparisonStore/ComparisonStore'

type Replacing = Pick<
  PromptActions,
  'confirmReplace' | 'replaceAfterSaving' | 'finishReplaceAfterSave' | 'cancelReplace'
>
type Picking = Omit<PromptActions, keyof Replacing>

function replacing(): Replacing & ThisType<ComparisonSelf> {
  return {
    async confirmReplace(): Promise<void> {
      const sources = this.pendingReplace
      this.pendingReplace = null
      if (sources) await this.loadReplacement(sources)
    },
    // The files wait while the save dialog is open, and load once it has
    // saved.
    replaceAfterSaving(): void {
      this.replaceAfterSave = this.pendingReplace
      this.pendingReplace = null
      this.showSaveDialog = true
    },
    async finishReplaceAfterSave(): Promise<void> {
      const sources = this.replaceAfterSave
      this.replaceAfterSave = null
      if (sources) await this.loadReplacement(sources)
    },
    cancelReplace(): void {
      this.pendingReplace = null
    }
  }
}

function picking(): Picking & ThisType<ComparisonSelf> {
  return {
    confirmPick(): void {
      const pending = this.pendingPick
      this.pendingPick = null
      if (pending) this.receive(pending.side, pending.file)
    },
    pickAfterSaving(): void {
      this.pickAfterSave = this.pendingPick
      this.pendingPick = null
      this.showSaveDialog = true
    },
    finishPickAfterSave(): void {
      const pending = this.pickAfterSave
      this.pickAfterSave = null
      if (pending) this.receive(pending.side, pending.file)
    },
    cancelPick(): void {
      this.pendingPick = null
    }
  }
}

// The prompts before work is thrown away, and what follows each answer.
export function promptActions(): PromptActions & ThisType<ComparisonSelf> {
  return { ...replacing(), ...picking() }
}
