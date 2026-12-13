// {example} and {v2} stand for the Diagrams tour's two snippets.
export function resolveSelector(
  selector: string,
  examples: Readonly<Partial<Record<string, string>>> | null
): string {
  return selector.replaceAll(/\{\w+\}/g, (blank) => examples?.[blank.slice(1, -1)] ?? '')
}
