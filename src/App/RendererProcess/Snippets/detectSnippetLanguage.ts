import { isClaudeLink } from '../../../Modules/Claude/renderer'
import { detectSnippetLanguage as detect } from '../../../Modules/Comparison/renderer'
import { validateJson } from '../../../Modules/TextTools/renderer'

const probes = { isClaudeLink, isValidJson: (text: string): boolean => validateJson(text).isValid }

// The language a snippet's text looks like, told with the app's own checks
// for a link and for JSON.
export const detectSnippetLanguage = (content: unknown): string => detect(content, probes)
