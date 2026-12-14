import { describe, expect, it } from 'vitest'
import { refusalText } from '../../../../src/App/RendererProcess/Sharing/refusalText'
import { t } from '../../../../src/Shared/Ui/Locale/t'

describe('refusalText', () => {
  it('falls back to the general words for a refusal it does not know', () => {
    expect(refusalText('no-such-code')).toBe(t('shareErrors.fallback'))
  })

  it('falls back to the words it is given', () => {
    expect(refusalText('no-such-code', 'shareErrors.importFailed')).toBe(
      t('shareErrors.importFailed')
    )
  })
})
