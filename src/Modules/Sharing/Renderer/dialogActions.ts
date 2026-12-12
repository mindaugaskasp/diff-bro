import type { DialogActions, Self } from './SharingStore'

// What a dialog opens, closes and asks for: a view never writes the store's
// state itself.
export function dialogActions(): DialogActions & ThisType<Self> {
  return {
    openKeyDialog(): void {
      this.isKeyDialogOpen = true
    },
    closeKeyDialog(): void {
      this.isKeyDialogOpen = false
    },
    openRotate(): void {
      this.isRotateOpen = true
    },
    closeRotate(): void {
      this.isRotateOpen = false
    },
    openTrusted(): void {
      this.isTrustedOpen = true
    },
    // The key just added stops being marked once its list is closed.
    closeTrusted(): void {
      Object.assign(this, { lastAdded: null, isTrustedOpen: false })
    },
    askRemoval(key): void {
      this.pendingRemoval = key
    },
    cancelRemoval(): void {
      this.pendingRemoval = null
    }
  }
}
