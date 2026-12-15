import { BLANK_PATTERN } from './blankPattern'

// The text with what was filled in. A blank with no answer is left as typed,
// so a partial fill shows and is not silently blanked.
export function fillTemplate(
  text: string | null | undefined,
  filled: Readonly<Record<string, string | null | undefined>> | null | undefined
): string {
  return (text ?? '').replaceAll(BLANK_PATTERN, (whole, name: string) => {
    const answer = filled?.[name]
    return answer === undefined || answer === null || answer === '' ? whole : answer
  })
}
