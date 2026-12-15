import { type Ref, ref } from 'vue'
import { activeLocale } from '../../../Shared/Ui/Locale/activeLocale'
import { DRAFTED_KEYS } from './draftedKeys'
import type { DraftSnapshot } from './DraftSnapshot'
import { draftSnapshotOf } from './draftSnapshotOf'
import type { DraftStores } from './draftStores'
import { holdWrites } from '../Persistence/holdWrites'
import { releaseWrites } from '../Persistence/releaseWrites'
import { restoreDraft } from './restoreDraft'

export type DraftChoice = 'save' | 'discard' | 'keep'

// One opening of Settings: its edits apply live but reach disk only on Save.
export class SettingsDraftSession {
  public readonly asking: Ref<boolean> = ref(false)
  private readonly generation = ref(0)
  private start = ''
  private snapshot: DraftSnapshot | null = null
  private locale = ''
  private after: (() => void) | null = null

  public constructor(
    private readonly stores: DraftStores,
    private readonly close: () => void
  ) {}

  public begin(): void {
    this.snapshot = draftSnapshotOf(this.stores, { isLive: false })
    this.start = JSON.stringify(this.snapshot)
    this.locale = activeLocale()
    this.generation.value++
    holdWrites(DRAFTED_KEYS)
  }

  public isDirty(): boolean {
    const current = JSON.stringify(draftSnapshotOf(this.stores, { isLive: true }))
    return this.generation.value > 0 && current !== this.start
  }

  public requestClose(after: (() => void) | null = null): void {
    if (this.asking.value) return
    this.after = after
    if (this.isDirty()) this.asking.value = true
    else this.leave(false)
  }

  public answer(choice: DraftChoice): void {
    if (choice !== 'keep') {
      this.leave(choice === 'save')
      return
    }
    this.asking.value = false
    this.after = null
  }

  // Save: what was held goes to disk, and a new draft starts from it.
  public commit(): void {
    this.end(true)
    this.begin()
  }

  // An unmount with the draft still open discards it.
  public discard(): void {
    this.end(false)
  }

  private end(isCommitted: boolean): void {
    const was = this.snapshot
    if (was === null) return
    this.snapshot = null
    if (isCommitted) releaseWrites(true)
    else restoreDraft(this.stores, was, this.locale)
  }

  private leave(isCommitted: boolean): void {
    this.end(isCommitted)
    this.asking.value = false
    this.close()
    this.after?.()
    this.after = null
  }
}
