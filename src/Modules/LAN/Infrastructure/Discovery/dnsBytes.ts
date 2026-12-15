const BYTE = 0xff

function uint16(number: number): Buffer {
  return Buffer.from([number >> 8, number & BYTE])
}

function uint32(number: number): Buffer {
  return Buffer.from([
    (number >>> 24) & BYTE,
    (number >> 16) & BYTE,
    (number >> 8) & BYTE,
    number & BYTE
  ])
}

// Each text behind one byte saying how long it is.
function lengthPrefixed(texts: readonly string[]): Buffer {
  return Buffer.concat(
    texts.flatMap((text) => {
      const bytes = Buffer.from(text)
      return [Buffer.from([bytes.length]), bytes]
    })
  )
}

function dnsName(dotted: string): Buffer {
  return Buffer.concat([lengthPrefixed(dotted.split('.')), Buffer.from([0])])
}

// How DNS writes numbers, names and lists of text.
export const dnsBytes = { uint16, uint32, lengthPrefixed, dnsName }
