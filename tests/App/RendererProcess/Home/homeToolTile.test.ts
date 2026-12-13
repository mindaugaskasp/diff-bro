import { describe, expect, it } from 'vitest'
import { homeToolTile } from '../../../../src/App/RendererProcess/Home/homeToolTile'
import { toolHue } from '../../../../src/Modules/TextTools/renderer'

describe('a tool on Home', () => {
  it('carries its action and its group hue, and no tags', () => {
    const tool = { id: 'jwt', name: 'JWT', icon: 'key', action: 'tool-jwt' }
    expect(homeToolTile(tool)).toEqual({
      kind: 'tool',
      id: 'jwt',
      name: 'JWT',
      action: 'tool-jwt',
      hue: toolHue('jwt'),
      icon: 'key',
      tags: []
    })
  })
})
