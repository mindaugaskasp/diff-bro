export interface CastAllowance {
  readonly file: string
  readonly reason: string
}

// Files allowed an `as` cast. An entry is added only with a written reason.
export const CAST_ALLOWLIST: readonly CastAllowance[] = [
  {
    file: 'src/Shared/Kernel/brandOf.ts',
    reason: 'Branding is a cast by definition; this is the one place it is written.'
  },
  {
    file: 'src/Shared/Ipc/channelApi.ts',
    reason: 'Object.fromEntries returns a plain record; the mapped client type is restored here.'
  },
  {
    file: 'tests/Characterisation/Spreadsheet/subject.ts',
    reason: 'The frozen suites feed loosely typed and malformed input on purpose; cast here.'
  },
  {
    file: 'tests/Characterisation/TextTools/subject.ts',
    reason: 'The frozen suites hand in half-formed trees and loose input on purpose; cast here.'
  },
  {
    file: 'tests/Characterisation/TextTools/mainSubject.ts',
    reason: 'The frozen suites send wrong-shaped requests and read answers of two eras; cast here.'
  },
  {
    file: 'tests/Characterisation/TextTools/rendererSubject.ts',
    reason: 'The frozen suites hand the surface faked events and elements on purpose; cast here.'
  },
  {
    file: 'tests/Characterisation/Clipboard/subject.ts',
    reason: 'The frozen suite sends wrong-shaped requests and reads answers of two eras; cast here.'
  },
  {
    file: 'tests/Characterisation/Mail/subject.ts',
    reason: 'The frozen suite reads answers of two eras and fakes the modules round the hand-off.'
  },
  {
    file: 'tests/Characterisation/Mail/rendererSubject.ts',
    reason: 'The frozen suite reads a store of two eras and installs a fake window.api; cast here.'
  },
  {
    file: 'tests/Characterisation/Backup/subject.ts',
    reason:
      'The frozen suite hands the surface archives and names of the wrong shape on purpose and reads answers of two eras; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/Backup/rendererSubject.ts',
    reason:
      'The frozen suite reads legacy stores by the members it uses and installs a fake window.api; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/Cli/subject.ts',
    reason:
      'The frozen suite hands the parser and the completer argv and names of the wrong shape on purpose and reads answers of two eras; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/Cli/ioSubject.ts',
    reason:
      'The frozen suite hands the draft reader paths of the wrong shape on purpose and reads the reader and shim answers of two eras; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/Cli/rendererSubject.ts',
    reason:
      'The frozen suite reads the name completion of two eras by the members it uses; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/Runner/subject.ts',
    reason:
      'The frozen suite hands the runner rules requests and files of the wrong shape on purpose and reads answers of two eras; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/Runner/channelSubject.ts',
    reason:
      'The frozen suite installs a fake Electron and reads channel answers of two eras by the members it uses; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/Runner/rendererSubject.ts',
    reason:
      'The frozen suite reads the store and composables of two eras by the members it uses and installs a scripted main; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/Claude/subject.ts',
    reason:
      'The frozen suite composes an MCP session over a profile on disk and reads grants, replies and proposals of two eras; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/Claude/connectSubject.ts',
    reason:
      'The frozen suite reads the setup, config and hand-over answers of two eras by the members it uses; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/Claude/channelSubject.ts',
    reason:
      'The frozen suite installs a fake Electron and reads channel answers of two eras by the members it uses; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/Claude/rendererSubject.ts',
    reason:
      'The frozen suite reads the store of two eras by the members it uses and installs a scripted main, library and tabs; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/LAN/subject.ts',
    reason:
      'The frozen suite reads the address, frame, mDNS and peer rules of two eras by the members it uses; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/LAN/socketSubject.ts',
    reason:
      'The frozen suite reads the listener and its connections of two eras by the members it uses; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/LAN/discoverySubject.ts',
    reason:
      'The frozen suite puts a recording socket in place of the multicast one and reads discovery of two eras; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/LAN/sessionSubject.ts',
    reason:
      'The frozen suite installs stand-in sockets and reads the session of two eras by the members it uses; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/LAN/rulesSubject.ts',
    reason:
      'The frozen suite reads the codes, notices, settings and inbox of two eras by the members it uses; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/LAN/pairingSubject.ts',
    reason:
      'The frozen suite joins two parties by a connection of two halves and reads pairing of two eras; both are cast in here.'
  },
  {
    file: 'tests/Characterisation/LAN/lanChannelSubject.ts',
    reason:
      'The frozen suite installs a fake Electron, Sharing and sockets and reads channel answers of two eras; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/LAN/rendererSubject.ts',
    reason:
      'The frozen suite reads the store of two eras by the members it uses and installs a scripted main, notices and tabs; they are cast in here.'
  },
  {
    file: 'tests/Characterisation/Vault/cryptSubject.ts',
    reason: 'The frozen suite casts the answers of the cipher and deriver of two eras.'
  },
  {
    file: 'tests/Characterisation/Vault/filesSubject.ts',
    reason: 'The frozen suite casts the file list and move plan of two eras.'
  },
  {
    file: 'tests/Characterisation/Vault/inboxSubject.ts',
    reason: 'The frozen suite casts proposals kept by two eras.'
  },
  {
    file: 'tests/Characterisation/Vault/keySubject.ts',
    reason: 'The frozen suite casts a fake keychain and channel answers of two eras.'
  },
  {
    file: 'tests/Characterisation/Vault/storageSubject.ts',
    reason: 'The frozen suite casts fake dialogs and channel answers of two eras.'
  },
  {
    file: 'tests/Characterisation/Vault/rendererSubject.ts',
    reason: 'The frozen suite casts a scripted main and the store of two eras.'
  },
  {
    file: 'tests/legacyVaultBridge.ts',
    reason: 'Legacy tests script the bridge as plain objects; two old names are cast.'
  },
  {
    file: 'tests/Characterisation/Sharing/*Subject.ts',
    reason: 'The frozen suites cast the answers of Sharing of two eras, and a fake Electron.'
  },
  {
    file: 'tests/Characterisation/Merge/*Subject.ts',
    reason: 'The frozen suites cast the answers of Merge of two eras, and a fake Electron.'
  },
  {
    file: 'tests/Characterisation/Snippets/*Subject.ts',
    reason: 'The frozen suites cast the answers of Snippets of two eras, and a fake Electron.'
  },
  {
    file: 'tests/Characterisation/Comparison/*Subject.ts',
    reason: 'The frozen suites cast the answers of Comparison of two eras, and a fake Electron.'
  },
  {
    file: 'tests/Characterisation/Tabs/*Subject.ts',
    reason: 'The frozen suites cast the answers of Tabs of two eras, and loosely shaped tabs.'
  },
  {
    file: 'tests/Characterisation/Settings/*Subject.ts',
    reason: 'The frozen suites cast the answers of Settings of two eras, and files edited by hand.'
  },
  {
    file: 'tests/Characterisation/ImageExport/*Subject.ts',
    reason: 'The frozen suites cast the answers of ImageExport of two eras, and a fake Electron.'
  }
]
