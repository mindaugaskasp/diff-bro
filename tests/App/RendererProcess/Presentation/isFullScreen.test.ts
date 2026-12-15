import { describe, expect, it } from 'vitest'
import { isFullScreen } from '../../../../src/App/RendererProcess/Presentation/isFullScreen'
import { recordingApi } from '../recordingApi'

describe('isFullScreen', () => {
  it('follows what main says, listening once however often it is asked', () => {
    const told: ((isNowFull: boolean) => void)[] = []
    const api = recordingApi({
      onFullScreenChange: (listener: (isNowFull: boolean) => void): void => {
        told.push(listener)
      }
    })
    const isFullAtFirst = isFullScreen()
    for (const listener of told) listener(true)
    expect([isFullAtFirst, isFullScreen(), api.callsTo('onFullScreenChange').length]).toEqual([
      false,
      true,
      1
    ])
  })
})
