import { isXmlTrue } from './isXmlTrue'
import type { SheetReference } from './SheetReference'
import type { XmlSink } from './XmlSink'
import type { XmlElement } from './XmlElement'

const HIDDEN_STATES: readonly string[] = ['hidden', 'veryHidden']

function referenceOf(element: XmlElement): SheetReference {
  return {
    name: element.decodedAttribute('name') ?? '',
    relationId: element.attribute('r:id') ?? element.attribute('r:Id') ?? '',
    isHidden: HIDDEN_STATES.includes(element.attribute('state') ?? '')
  }
}

export class WorkbookPartParser implements XmlSink {
  private readonly references: SheetReference[] = []
  private isCountingFrom1904 = false

  public open(element: XmlElement): void {
    if (element.name === 'workbookPr') {
      this.isCountingFrom1904 = isXmlTrue(element.attribute('date1904'))
    } else if (element.name === 'sheet') {
      this.references.push(referenceOf(element))
    }
  }

  public sheets(): readonly SheetReference[] {
    return this.references
  }

  public isDate1904(): boolean {
    return this.isCountingFrom1904
  }
}
