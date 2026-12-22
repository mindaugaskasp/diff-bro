import { builtinFormatCode } from '../NumberFormat/builtinFormatCode'
import type { XmlSink } from './XmlSink'
import type { XmlElement } from './XmlElement'

const MAX_FORMATS = 65_536

function formatIdOf(element: XmlElement, fallback: string): number {
  return Number.parseInt(element.attribute('numFmtId') ?? fallback, 10)
}

// Read for the number format behind each style index, and nothing else.
export class StylesParser implements XmlSink {
  private readonly custom = new Map<number, string>()
  private readonly formatIds: number[] = []
  private isInCellFormats = false
  private isInCustomFormats = false

  public open(element: XmlElement): void {
    if (element.name === 'cellXfs') this.isInCellFormats = true
    else if (element.name === 'numFmts') this.isInCustomFormats = true
    else if (element.name === 'numFmt') this.addCustom(element)
    else if (element.name === 'xf') this.addCellFormat(element)
  }

  public close(name: string): void {
    if (name === 'cellXfs') this.isInCellFormats = false
    else if (name === 'numFmts') this.isInCustomFormats = false
  }

  // One format code per style index: what a cell's `s` attribute points at.
  public formatCodes(): string[] {
    return this.formatIds.map((id) => this.custom.get(id) ?? builtinFormatCode(id))
  }

  private addCustom(element: XmlElement): void {
    if (!this.isInCustomFormats) return
    const id = formatIdOf(element, '')
    if (Number.isInteger(id)) this.custom.set(id, element.decodedAttribute('formatCode') ?? '')
  }

  private addCellFormat(element: XmlElement): void {
    if (!this.isInCellFormats || this.formatIds.length >= MAX_FORMATS) return
    const id = formatIdOf(element, '0')
    this.formatIds.push(Number.isInteger(id) ? id : 0)
  }
}
