// The service this app announces, and the record kinds it reads and writes.
export const MDNS = {
  service: '_diffbro._tcp.local',
  announceTtl: 120,
  group: '224.0.0.251',
  port: 5353,
  pointer: 12,
  text: 16,
  server: 33,
  classIn: 1,
  cacheFlush: 0x80_00
} as const
