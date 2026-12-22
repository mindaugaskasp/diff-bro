import type { ComparisonAdapter } from './ComparisonAdapter'
import { languageForName } from '../Language/languageForName'
import type { Comparable } from './Comparable'
import type { LoadedFile } from './LoadedFile'

// The signs a language is told by sit near the top of a file, and running
// them over megabytes of pasted text costs more than colouring is worth.
const DETECT_LIMIT = 50_000

// Reads any file as text. It is what every file falls back to.
export class TextAdapter implements ComparisonAdapter {
  public readonly id = 'text'
  public readonly kind = 'text'

  public constructor(private readonly detectLanguage: (text: string) => string) {}

  public isMatch(): boolean {
    return true
  }

  // A known extension decides. A file with none, such as a Dockerfile or
  // pasted text under a made-up name, is told by its content.
  public comparableOf(file: LoadedFile): Comparable {
    const name = typeof file.name === 'string' ? file.name : ''
    const text = typeof file.content === 'string' ? file.content.slice(0, DETECT_LIMIT) : ''
    const language = languageForName(name) ?? this.detectLanguage(text)
    return { kind: 'text', text: file.content, language }
  }

  public isSameContent(
    ...[first, second]: [LoadedFile | null | undefined, LoadedFile | null | undefined]
  ): boolean {
    return first?.content === second?.content
  }
}
