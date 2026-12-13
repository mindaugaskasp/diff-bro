import { toolHue } from '../../../Modules/TextTools/renderer'
import type { HomeTile } from './HomeTile'

export interface HomeTool {
  readonly id: string
  readonly name: string
  readonly icon: string
  readonly action: string
}

export function homeToolTile(tool: HomeTool): HomeTile {
  return {
    kind: 'tool',
    id: tool.id,
    name: tool.name,
    action: tool.action,
    hue: toolHue(tool.id),
    icon: tool.icon,
    tags: []
  }
}
