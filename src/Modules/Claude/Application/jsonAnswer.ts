import type { ToolAnswer } from './ToolAnswer'

export function jsonAnswer(told: unknown): ToolAnswer {
  return { content: [{ type: 'text', text: JSON.stringify(told, null, 2) }] }
}
