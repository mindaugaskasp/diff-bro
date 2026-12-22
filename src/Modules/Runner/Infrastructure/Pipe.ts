export interface Pipe {
  setEncoding(encoding: 'utf8'): void
  on(event: 'data', listener: (raw: string) => void): unknown
}
