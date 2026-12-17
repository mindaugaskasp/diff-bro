import { describe, expect, it } from 'vitest'
import { REGEX_FLAG_NAMES } from '../../../../../src/Modules/TextTools/Domain/Regex/regexFlagNames'
import { REGEX_FLAGS } from '../../../../../src/Modules/TextTools/Domain/Regex/regexFlags'
import { t } from '../../../../../src/Shared/Ui/Locale/t'

describe('the names of the regex flags', () => {
  it('gives every flag a word and a tip the catalogue holds', () => {
    for (const flag of REGEX_FLAGS) {
      const { wordKey, tipKey } = REGEX_FLAG_NAMES[flag]
      expect(t(wordKey)).not.toBe(wordKey)
      expect(t(tipKey)).not.toBe(tipKey)
    }
  })
})
