import type { XmlSink } from './XmlSink'
import type { XmlElement } from './XmlElement'

// A target is relative to xl/, or absolute from the package root.
function partNameOf(target: string): string {
  return target.startsWith('/') ? target.slice(1) : `xl/${target}`
}

// Ids come from the file, so they key a Map and never a plain object.
export class RelationshipsParser implements XmlSink {
  private readonly targets = new Map<string, string>()

  public open(element: XmlElement): void {
    if (element.name !== 'Relationship') return
    const id = element.attribute('Id')
    const target = element.attribute('Target')
    if (id && target) this.targets.set(id, target)
  }

  public partFor(relationId: string): string | undefined {
    const target = this.targets.get(relationId)
    return target === undefined ? undefined : partNameOf(target)
  }
}
