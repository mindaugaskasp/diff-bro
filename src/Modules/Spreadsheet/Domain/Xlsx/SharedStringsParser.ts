import type { XmlSink } from './XmlSink'
import type { XmlElement } from './XmlElement'
import type { XmlText } from './XmlText'

// Rich-text runs join into one string; phonetic runs are left out.
export class SharedStringsParser implements XmlSink {
  private readonly collected: string[] = []
  private current = ''
  private isInText = false
  private phoneticDepth = 0

  public open(element: XmlElement): void {
    if (element.name === 'si') this.current = ''
    else if (element.name === 'rPh') this.phoneticDepth += 1
    else if (element.name === 't' && this.phoneticDepth === 0) this.isInText = true
  }

  public text(chunk: XmlText): void {
    if (this.isInText) this.current += chunk.decode()
  }

  public close(name: string): void {
    if (name === 't') this.isInText = false
    else if (name === 'rPh') this.phoneticDepth -= 1
    else if (name === 'si') this.commit()
  }

  public strings(): readonly string[] {
    return this.collected
  }

  private commit(): void {
    this.collected.push(this.current)
    this.current = ''
  }
}
