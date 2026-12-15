import { formatXml } from './formatXml'

export function stringifyXml(text: string, mode: 'pretty' | 'minify' = 'pretty'): string {
  return mode === 'minify' ? text.replaceAll(/>\s+</g, '><').trim() : formatXml(text)
}
