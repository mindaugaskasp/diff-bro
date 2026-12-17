import type { REGEX_FLAGS } from './regexFlags'

type RegexFlag = (typeof REGEX_FLAGS)[number]

interface FlagName {
  readonly wordKey: string
  readonly tipKey: string
}

export const REGEX_FLAG_NAMES: Readonly<Record<RegexFlag, FlagName>> = {
  g: { wordKey: 'toolRegex.flag.global', tipKey: 'toolRegex.flagTip.global' },
  i: { wordKey: 'toolRegex.flag.ignoreCase', tipKey: 'toolRegex.flagTip.ignoreCase' },
  m: { wordKey: 'toolRegex.flag.multiline', tipKey: 'toolRegex.flagTip.multiline' },
  s: { wordKey: 'toolRegex.flag.dotAll', tipKey: 'toolRegex.flagTip.dotAll' },
  u: { wordKey: 'toolRegex.flag.unicode', tipKey: 'toolRegex.flagTip.unicode' },
  y: { wordKey: 'toolRegex.flag.sticky', tipKey: 'toolRegex.flagTip.sticky' }
}
