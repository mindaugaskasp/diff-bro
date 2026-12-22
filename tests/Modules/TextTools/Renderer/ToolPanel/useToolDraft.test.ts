import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { clearToolDrafts } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/clearToolDrafts'
import { TOOL_DRAFTS } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/toolDrafts'
import { useToolDraft } from '../../../../../src/Modules/TextTools/Renderer/ToolPanel/useToolDraft'

const KEPT_CHARS = 262_144

afterEach(() => {
  clearToolDrafts()
})

describe('how much of a draft a closed tool keeps', () => {
  it('keeps a draft at the ceiling', async () => {
    const typed = 'a'.repeat(KEPT_CHARS)
    useToolDraft('json.input').value = typed
    await nextTick()
    expect(useToolDraft('json.input').value).toBe(typed)
  })

  it('keeps nothing of a draft past it, the shorter one before it included', async () => {
    const draft = useToolDraft('json.input')
    draft.value = 'short'
    await nextTick()
    draft.value = 'a'.repeat(KEPT_CHARS + 1)
    await nextTick()
    expect([TOOL_DRAFTS.has('json.input'), useToolDraft('json.input').value]).toEqual([false, ''])
  })
})
