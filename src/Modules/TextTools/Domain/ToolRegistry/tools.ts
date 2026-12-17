import type { Tool } from './Tool'

// The one registry every tool surface reads, so their icons and wording cannot drift.
export const TOOLS: readonly Tool[] = [
  {
    id: 'base64',
    nameKey: 'tools.base64.name',
    icon: 'binary',
    kindKey: 'tools.base64.kind',
    descKey: 'tools.base64.desc',
    action: 'tools-base64'
  },
  {
    id: 'json',
    nameKey: 'tools.json.name',
    icon: 'braces',
    kindKey: 'tools.json.kind',
    descKey: 'tools.json.desc',
    action: 'tools-json'
  },
  {
    id: 'xml',
    nameKey: 'tools.xml.name',
    icon: 'code',
    kindKey: 'tools.xml.kind',
    descKey: 'tools.xml.desc',
    action: 'tools-xml'
  },
  {
    id: 'uuid',
    nameKey: 'tools.uuid.name',
    icon: 'hash',
    kindKey: 'tools.uuid.kind',
    descKey: 'tools.uuid.desc',
    action: 'tools-uuid'
  },
  {
    id: 'jwt',
    nameKey: 'tools.jwt.name',
    icon: 'shield-check',
    kindKey: 'tools.jwt.kind',
    descKey: 'tools.jwt.desc',
    aliasKey: 'tools.alias.jwt',
    action: 'tools-jwt'
  },
  {
    id: 'epoch',
    nameKey: 'tools.epoch.name',
    icon: 'clock',
    kindKey: 'tools.epoch.kind',
    descKey: 'tools.epoch.desc',
    aliasKey: 'tools.alias.epoch',
    action: 'tools-epoch'
  },
  {
    id: 'url',
    nameKey: 'tools.url.name',
    icon: 'link',
    kindKey: 'tools.url.kind',
    descKey: 'tools.url.desc',
    aliasKey: 'tools.alias.url',
    action: 'tools-url'
  },
  {
    id: 'lines',
    nameKey: 'tools.lines.name',
    icon: 'list',
    kindKey: 'tools.lines.kind',
    descKey: 'tools.lines.desc',
    action: 'tools-lines'
  },
  {
    id: 'hash',
    nameKey: 'tools.hash.name',
    icon: 'fingerprint',
    kindKey: 'tools.hash.kind',
    descKey: 'tools.hash.desc',
    aliasKey: 'tools.alias.hash',
    action: 'tools-hash'
  },
  {
    id: 'regex',
    nameKey: 'tools.regex.name',
    icon: 'regex',
    kindKey: 'tools.regex.kind',
    descKey: 'tools.regex.desc',
    aliasKey: 'tools.alias.regex',
    action: 'tools-regex'
  },
  {
    id: 'crypt',
    nameKey: 'tools.crypt.name',
    icon: 'lock',
    kindKey: 'tools.crypt.kind',
    descKey: 'tools.crypt.desc',
    aliasKey: 'tools.alias.crypt',
    action: 'tools-crypt'
  },
  {
    id: 'patch',
    nameKey: 'tools.patch.name',
    icon: 'file',
    kindKey: 'tools.patch.kind',
    descKey: 'tools.patch.desc',
    action: 'apply-patch'
  }
]
