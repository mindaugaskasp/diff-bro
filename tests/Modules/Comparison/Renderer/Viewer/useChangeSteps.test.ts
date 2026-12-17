import { describe, expect, it } from 'vitest'
import type { LineChange } from '../../../../../src/Modules/Comparison/Domain/Toolbar/diffLineStats'
import { useChangeSteps } from '../../../../../src/Modules/Comparison/Renderer/Viewer/useChangeSteps'
import { openDesk } from '../Components/viewerDesk'

const changeAt = (line: number): LineChange => ({
  originalStartLineNumber: line,
  originalEndLineNumber: line,
  modifiedStartLineNumber: line,
  modifiedEndLineNumber: line
})

const VIEW = { isSideBySide: true, shouldIgnoreTrimWhitespace: false }

function followedSteps(): {
  steps: ReturnType<typeof useChangeSteps>
  editors: ReturnType<typeof openDesk>['editors']
} {
  const { editors } = openDesk()
  const steps = useChangeSteps()
  steps.follow(editors.editor(VIEW))
  return { steps, editors }
}

describe('useChangeSteps', () => {
  it('counts the changes the editor found, and none before it has compared', () => {
    const { steps } = followedSteps()
    expect(steps.count.value).toBe(0)
    steps.show([changeAt(3), changeAt(8)])
    expect(steps.count.value).toBe(2)
    steps.show(null)
    expect(steps.count.value).toBe(0)
  })

  it('steps forward from the cursor, saying where it stands, and wraps', () => {
    const { steps, editors } = followedSteps()
    steps.show([changeAt(3), changeAt(8), changeAt(20)])
    expect(steps.place.value).toBe(1)
    steps.step(1)
    steps.step(1)
    expect([editors.visited, steps.place.value]).toEqual([[3, 8], 2])
    steps.step(1)
    steps.step(1)
    expect([editors.visited.at(-1), steps.place.value]).toEqual([3, 1])
  })

  it('steps back, wrapping from the first change to the last', () => {
    const { steps, editors } = followedSteps()
    steps.show([changeAt(3), changeAt(8), changeAt(20)])
    steps.step(-1)
    expect([editors.visited, steps.place.value]).toEqual([[20], 3])
    steps.step(-1)
    expect(steps.place.value).toBe(2)
  })

  it('follows a cursor the reader moved', () => {
    const { steps, editors } = followedSteps()
    steps.show([changeAt(3), changeAt(8), changeAt(20)])
    editors.moveCursor(10)
    expect(steps.place.value).toBe(2)
    steps.step(1)
    expect(editors.visited).toEqual([20])
  })

  it('goes nowhere with no change, or before it follows an editor', () => {
    const { steps, editors } = followedSteps()
    steps.step(1)
    expect(editors.visited).toEqual([])
    const loose = useChangeSteps()
    loose.show([changeAt(3)])
    expect(() => {
      loose.step(1)
    }).not.toThrow()
  })
})
