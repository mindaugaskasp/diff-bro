import type { IconShape } from './IconShape'
import { ACTION_ICONS } from './actionIcons'
import { CONTENT_ICONS } from './contentIcons'
import { FORMAT_ICONS } from './formatIcons'
import { NAVIGATION_ICONS } from './navigationIcons'
import { SECURITY_ICONS } from './securityIcons'

export const ICONS: Readonly<Record<string, readonly IconShape[]>> = {
  ...NAVIGATION_ICONS,
  ...ACTION_ICONS,
  ...CONTENT_ICONS,
  ...SECURITY_ICONS,
  ...FORMAT_ICONS
}
