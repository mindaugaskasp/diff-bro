import type { ComparisonAdapter } from './ComparisonAdapter'
import type { Comparable } from './Comparable'
import type { LoadedFile } from './LoadedFile'

// Reads a file too large to hold. Main hands back where it is and not its
// text, so what is compared carries the path a viewer reads windows from.
export class StreamedAdapter implements ComparisonAdapter {
  public readonly id = 'streamed'
  public readonly kind = 'streamed'

  public isMatch(file: LoadedFile | null | undefined): boolean {
    return file?.kind === 'streamed'
  }

  public comparableOf(file: LoadedFile): Comparable {
    return { kind: 'streamed', path: file.path, name: file.name, size: file.size ?? 0 }
  }

  // It holds nothing to compare, so it never reads as changed.
  public isSameContent(): boolean {
    return true
  }
}
