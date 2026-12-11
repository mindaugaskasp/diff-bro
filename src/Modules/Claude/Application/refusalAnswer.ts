import type { ToolAnswer } from './ToolAnswer'

export function refusalAnswer(message: string): ToolAnswer {
  return { content: [{ type: 'text', text: message }], isError: true }
}
