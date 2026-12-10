// saxen ships no types; this is the part of its API the scanner uses.
declare module 'saxen' {
  type Attributes = Readonly<Record<string, string | undefined>>
  type DecodeEntities = (text: string) => string

  interface Handlers {
    openTag: (name: string, attributesOf: () => Attributes) => void
    closeTag: (name: string) => void
    text: (raw: string, decodeEntities: DecodeEntities) => void
    error: (fault: unknown) => void
  }

  interface SaxWalk {
    on<TEvent extends keyof Handlers>(event: TEvent, handler: Handlers[TEvent]): this
    parse(xml: string): this
    stop(): void
  }

  const saxParser: new () => SaxWalk
  export { saxParser as Parser }

  export function decode(text: string): string
}
