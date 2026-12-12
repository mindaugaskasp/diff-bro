// The LAN module's views, bound to the app's own stores for the parts of the
// renderer that are still legacy.
export { isUpdateNeeded } from '../../Modules/LAN/renderer'
export { default as NetworkSettings } from './LanNetworkSettings.vue'
export { default as NotificationBell } from './LanNotificationBell.vue'
export { default as PairingDialogs } from './LanPairingDialogs.vue'
export { default as ReceivedBar } from './LanReceivedBar.vue'
