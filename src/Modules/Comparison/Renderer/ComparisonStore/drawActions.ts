import type { ComparisonSelf, DrawActions } from './ComparisonStore'

// What a viewer tells the comparison of what it drew.
export function drawActions(): DrawActions & ThisType<ComparisonSelf> {
  return {
    showStats(stats): void {
      this.stats = stats
    },
    markDrawn(): void {
      this.diffRevision += 1
    },
    showAllStructure(isWhole): void {
      this.structureShowAll = isWhole
    },
    setViewOption(option, isOn): void {
      this[option] = isOn
    },
    stepChange(delta): void {
      this.changeStep = { delta }
    }
  }
}
