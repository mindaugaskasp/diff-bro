import { TOOL_GROUPS } from './toolGroups'

const HUE_OF = new Map(TOOL_GROUPS.flatMap((group) => group.ids.map((id) => [id, group.hue])))

export function toolHue(id: string): string {
  return HUE_OF.get(id) ?? 'format'
}
