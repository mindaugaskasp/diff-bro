import { parseTemplateVars } from './parseTemplateVars'

// The blanks of a claude prompt, kept as plain metadata so a row can say
// "fillable on copy" without the key. None for any other language, where
// the braces are template code.
export function promptVars(language: string, content: string): string[] {
  return language === 'claude' ? parseTemplateVars(content) : []
}
