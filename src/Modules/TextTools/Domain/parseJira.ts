import type { Block } from './Block'
import { JiraParser } from './JiraParser'

export function parseJira(source: string | null | undefined): Block[] {
  return new JiraParser(source ?? '').parse()
}
