import type { BrowserWindow } from 'electron'
import { fadeOutQuickLook } from './fadeOutQuickLook'
import { LAUNCHER } from './launcher'

export const ensureLauncher = (): BrowserWindow => LAUNCHER.ensure(fadeOutQuickLook)
