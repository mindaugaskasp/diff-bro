import type { Tool } from './Tool'
import { TOOLS } from './tools'

const BY_ID = new Map(TOOLS.map((tool) => [tool.id, tool]))

export function toolById(id: string): Tool | undefined {
  return BY_ID.get(id)
}
