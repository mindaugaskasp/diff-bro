// Windows FILEDESCRIPTORW: a fixed 592-byte record, of which the last 520 are
// cFileName as WCHAR[MAX_PATH].
const DESCRIPTOR_BYTES = 592
const COUNT_BYTES = 4
const NAME_BYTES = 520
const LONGEST_NAME = 259
const FLAGS_AT = COUNT_BYTES
const ATTRIBUTES_AT = COUNT_BYTES + 36
const WRITE_TIME_AT = COUNT_BYTES + 56
const SIZE_HIGH_AT = COUNT_BYTES + 64
const SIZE_LOW_AT = COUNT_BYTES + 68
const NAME_AT = COUNT_BYTES + 72
const FD_ATTRIBUTES = 0x04
const FD_WRITESTIME = 0x20
const FD_FILESIZE = 0x40
const FILE_ATTRIBUTE_NORMAL = 0x80
// FILETIME counts 100ns ticks from 1601; Date counts milliseconds from 1970.
const FILETIME_EPOCH_OFFSET_MS = 11_644_473_600_000
const TICKS_PER_MS = 10_000n
const LOW_WORD = 0xffff_ffffn
const WORD = 2 ** 32

function stampTime(record: Buffer, moment: number): void {
  const ticks = BigInt(moment + FILETIME_EPOCH_OFFSET_MS) * TICKS_PER_MS
  record.writeUInt32LE(Number(ticks & LOW_WORD), WRITE_TIME_AT)
  record.writeUInt32LE(Number(ticks >> 32n), WRITE_TIME_AT + 4)
}

// FILEGROUPDESCRIPTORW for one file: the shell's "here is a file, ask me for its
// bytes". The name is cut to leave room for its terminator, or it would run
// into whatever follows it in the receiver's copy of the struct.
export function fileGroupDescriptor(name: string, size: number, moment = Date.now()): Buffer {
  const record = Buffer.alloc(COUNT_BYTES + DESCRIPTOR_BYTES)
  record.writeUInt32LE(1, 0)
  record.writeUInt32LE(FD_ATTRIBUTES | FD_WRITESTIME | FD_FILESIZE, FLAGS_AT)
  record.writeUInt32LE(FILE_ATTRIBUTE_NORMAL, ATTRIBUTES_AT)
  stampTime(record, moment)
  record.writeUInt32LE(Math.floor(size / WORD), SIZE_HIGH_AT)
  record.writeUInt32LE(size >>> 0, SIZE_LOW_AT)
  const encoded = Buffer.from(name.slice(0, LONGEST_NAME), 'utf16le')
  encoded.copy(record, NAME_AT, 0, Math.min(encoded.length, NAME_BYTES - 2))
  return record
}
