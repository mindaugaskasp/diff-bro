/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return -- typescript-eslint reads a dynamic .vue import as any; vue-tsc types it */
import { defineAsyncComponent } from 'vue'

// The dialogs seldom opened, loaded when first asked for rather than on the
// window's way to its first paint.
export const lazyDialogs = {
  SettingsDialog: defineAsyncComponent(async () => import('../Settings/SettingsDialog.vue')),
  ShareDiffDialog: defineAsyncComponent(
    async () => import('../Sharing/SharingShareDiffDialog.vue')
  ),
  TrustedKeysDialog: defineAsyncComponent(
    async () => import('../Sharing/SharingTrustedKeysDialog.vue')
  ),
  RotateKeyDialog: defineAsyncComponent(
    async () => import('../Sharing/SharingRotateKeyDialog.vue')
  ),
  PairingDialogs: defineAsyncComponent(async () => import('../LAN/LanPairingDialogs.vue')),
  ConflictsDialog: defineAsyncComponent(async () => import('../Merge/MergeConflictsDialog.vue'))
}
