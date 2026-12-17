import { ref } from 'vue'
import { activeLocale } from '../../../Shared/Ui/Locale/activeLocale'
import { DRAFTED_KEYS } from './draftedKeys'
import type { DraftSnapshot } from './DraftSnapshot'
import { draftSnapshotOf } from './draftSnapshotOf'
import type { DraftStores } from './draftStores'
import { holdWrites } from '../Persistence/holdWrites'
import { releaseWrites } from '../Persistence/releaseWrites'
import { restoreDraft } from './restoreDraft'

// One opening of Settings: its edits apply live but reach disk only on Save.
export class SettingsDraftSession {
  private readonly generation = ref(0)
  private start = ''
  private snapshot: DraftSnapshot | null = null
  private locale = ''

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

  // Escape, Close and the X: unsaved edits are dropped without asking.
  public leave(after: (() => void) | null = null): void {
    this.end(false)
    this.close()
    after?.()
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
}
