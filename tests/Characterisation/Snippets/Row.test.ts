import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DIFF_DRAG_TYPE, DRAG_TYPE } from './rulesSubject'
import { type Scene, openColorMenu, openDrag, openScene, textOf } from './sceneSubject'

let scene: Scene

beforeEach(() => {
  scene = openScene()
})

const transferOf = (text: string, types: string[] = [DRAG_TYPE]): object => ({
  types,
  ['getData']: (): string => text
})

const DIAGRAM = 'flowchart TD\n  A --> B'
const IDLE_MS = 1600

// Asks to copy a prompt with blanks, which leaves its fill-in pending.
async function pendingOn(content: string): Promise<string | null> {
  const id = await scene.library.create({ name: 'review', content, language: 'claude' })
  await scene.rowActions(id).copySnippet()
  return id
}

describe("a row's drag", () => {
  it('carries the id alone, and allows both the compare drop and the reorder', () => {
    const put = openDrag().dragOf({ id: 'e1', name: 'Deploy config', secret: false })
    expect(put).toEqual({ flavour: DRAG_TYPE, text: '["e1"]', effectAllowed: 'copyMove' })
  })

  it('is refused for a secret snippet: nothing is put on it', () => {
    expect(openDrag().dragOf({ id: 's1', name: 'Prod key', secret: true })).toBeNull()
  })

  it('is known by its flavour while it is over a pane, where its payload cannot be read', () => {
    const drag = openDrag()
    expect(drag.isSnippetDragType(transferOf(''))).toBe(true)
    expect(drag.isSnippetDragType(transferOf('', ['Files']))).toBe(false)
    expect(drag.isSnippetDragType(transferOf('', [DIFF_DRAG_TYPE]))).toBe(false)
    expect(drag.isSnippetDragType(null)).toBe(false)
  })

  it('is read on the drop as the ids it carried, and is a snippet drag only when it carried one', () => {
    const drag = openDrag()
    expect(drag.idsIn(transferOf('["a","b","c"]'))).toEqual(['a', 'b'])
    expect(drag.isSnippetDrag(transferOf('["a"]'))).toBe(true)
    expect(drag.isSnippetDrag(transferOf('[]'))).toBe(false)
    expect(drag.isSnippetDrag(transferOf('["a"]', ['Files']))).toBe(false)
  })
})

describe("a row's menu", () => {
  it('offers the row’s actions, six colours, None, Secret, then Delete', () => {
    expect(openColorMenu(null).targets).toEqual([
      'copy',
      'favorite',
      'export',
      'color:rose',
      'color:amber',
      'color:green',
      'color:teal',
      'color:blue',
      'color:violet',
      'color:none',
      'secret',
      'delete'
    ])
  })

  it('opens with the cursor on its first line, whatever the row wears', () => {
    expect(openColorMenu('green').cursor()).toBe(0)
    expect(openColorMenu(null).cursor()).toBe(0)
  })

  it('steps with the arrows and wraps at both ends, and jumps with Home and End', () => {
    const menu = openColorMenu('rose')
    menu.isKeyTaken('ArrowLeft')
    expect(menu.cursor()).toBe(11)
    menu.isKeyTaken('ArrowRight')
    menu.isKeyTaken('ArrowDown')
    expect(menu.cursor()).toBe(1)
    menu.isKeyTaken('ArrowUp')
    expect(menu.cursor()).toBe(0)
    menu.isKeyTaken('End')
    expect(menu.cursor()).toBe(11)
    menu.isKeyTaken('Home')
    expect(menu.cursor()).toBe(0)
  })

  it('applies the colour under the cursor on Enter or Space, and clears on None', () => {
    const menu = openColorMenu('rose')
    menu.point(menu.targets.indexOf('color:blue'))
    menu.isKeyTaken('Enter')
    menu.point(menu.targets.indexOf('color:none'))
    menu.isKeyTaken(' ')
    expect(menu.picked).toEqual(['blue', null])
    expect(menu.asked).toEqual([])
  })

  it('clears the colour when the one the row already has is picked again', () => {
    const menu = openColorMenu('teal')
    menu.point(menu.targets.indexOf('color:teal'))
    menu.isKeyTaken('Enter')
    menu.point(menu.targets.indexOf('color:rose'))
    menu.isKeyTaken('Enter')
    expect(menu.picked).toEqual([null, 'rose'])
  })

  it('takes Copy, Secret and Delete from their own lines, and closes on Escape', () => {
    const menu = openColorMenu(null)
    menu.isKeyTaken('Enter')
    menu.point(menu.targets.indexOf('secret'))
    menu.isKeyTaken('Enter')
    menu.isKeyTaken('End')
    menu.isKeyTaken('Enter')
    menu.isKeyTaken('Escape')
    expect(menu.asked).toEqual(['copy', 'secret', 'delete', 'close'])
    expect(menu.picked).toEqual([])
  })

  it('keeps the keys it acts on from what is behind the menu, and leaves the rest', () => {
    const menu = openColorMenu(null)
    expect(menu.isKeyTaken('Escape')).toBe(true)
    expect(menu.isKeyTaken('ArrowDown')).toBe(true)
    expect(menu.isKeyTaken('a')).toBe(false)
    expect(menu.isKeyTaken('Tab')).toBe(false)
  })
})

describe("a row's buttons", () => {
  it('copy the snippet and say so beside the list', async () => {
    const id = await scene.library.create({ name: 'query', content: 'SELECT 1', language: 'sql' })
    await scene.rowActions(id).copySnippet()
    expect(scene.desk.copied).toEqual(['SELECT 1'])
    expect(scene.desk.sidebarNotices).toEqual([
      textOf('snippetRow.copiedNotice', { name: 'Query' })
    ])
    expect(scene.desk.notices).toEqual([])
  })

  it('say the copy failed when the clipboard refuses it', async () => {
    const id = await scene.library.create({ name: 'query', content: 'SELECT 1', language: 'sql' })
    scene.desk.isCopyDone = false
    await scene.rowActions(id).copySnippet()
    expect(scene.desk.notices).toEqual([textOf('snippetRow.copyFailed')])
    expect(scene.desk.sidebarNotices).toEqual([])
  })

  it('ask for the blanks first when the snippet has any, and copy nothing yet', async () => {
    const id = await scene.library.create({
      name: 'review',
      content: 'Review {{file}}',
      language: 'claude'
    })
    await scene.rowActions(id).copySnippet()
    expect(scene.desk.copied).toEqual([])
    expect(scene.library.state().pendingFill).toEqual({
      name: 'Review',
      content: 'Review {{file}}',
      snippetId: id
    })
  })

  it('copy a diagram as it is: its braces draw a hexagon', async () => {
    const content = 'flowchart TD\n  A{{Decide}} --> B'
    const id = await scene.library.create({ name: 'flow', content, language: 'mermaid' })
    await scene.rowActions(id).copySnippet()
    expect(scene.desk.copied).toEqual([content])
    expect(scene.library.state().pendingFill).toBeNull()
  })

  it('do nothing with a snippet that cannot be opened', async () => {
    const id = await scene.library.create({ name: 'query', content: 'SELECT 1' })
    scene.library.main.isKeyAvailable = false
    const actions = scene.rowActions(id)
    await actions.copySnippet()
    await actions.viewDiagram()
    expect(scene.desk.copied).toEqual([])
    expect(scene.desk.diagrams).toEqual([])
    expect(scene.desk.sidebarNotices).toEqual([])
  })

  it('open a diagram in the viewer under the snippet’s name', async () => {
    const code = 'flowchart TD\n  A --> B'
    const id = await scene.library.create({ name: 'flow', content: code, language: 'mermaid' })
    await scene.rowActions(id).viewDiagram()
    expect(scene.desk.diagrams).toEqual([{ name: 'Flow', code }])
  })

  it('hand main the first word of a URL snippet to open', async () => {
    const id = await scene.library.create({
      name: 'board',
      content: '  https://example.com/board  second line',
      language: 'url'
    })
    await scene.rowActions(id).openUrl()
    expect(scene.desk.links).toEqual(['https://example.com/board'])
    expect(scene.desk.notices).toEqual([])
  })

  it('say there is no link to open when main refuses it, or the snippet is blank or does not open', async () => {
    const id = await scene.library.create({ name: 'board', content: 'ftp://x', language: 'url' })
    scene.desk.linkRefusal = 'unsafe'
    await scene.rowActions(id).openUrl()
    scene.library.main.isKeyAvailable = false
    await scene.rowActions(id).openUrl()
    expect(scene.desk.links).toEqual(['ftp://x'])
    expect(scene.desk.notices).toEqual([
      textOf('snippetRow.noOpenableLink'),
      textOf('snippetRow.noOpenableLink')
    ])
  })

  it('offer main the first claude.ai link of a snippet, and say when it has none', async () => {
    const { library } = scene
    const linked = await library.create({
      name: 'chat',
      content: 'See https://claude.ai/chat/abc and https://claude.ai/chat/def',
      language: 'plaintext'
    })
    const plain = await library.create({ name: 'note', content: 'no link here' })
    await scene.rowActions(linked).openLink()
    await scene.rowActions(plain).openLink()
    expect(scene.desk.claudeLinks).toEqual(['https://claude.ai/chat/abc'])
    expect(scene.desk.notices).toEqual([textOf('snippetRow.noClaudeLink')])
  })
})

describe('the fill-in on a copy', () => {
  it('starts with every blank empty, under the snippet’s name', async () => {
    await pendingOn('Review {{file}} for {{issue}} on {{today}}')
    const fill = scene.fill()
    expect(fill.name).toBe('Review')
    expect(fill.vars).toEqual(['file', 'issue', 'today'])
    expect(fill.values()).toEqual({ file: '', issue: '', today: '' })
  })

  it('starts with the date blanks filled in when that is switched on', async () => {
    await pendingOn('Review {{file}} on {{today}}')
    scene.desk.shouldPrefillDates = true
    const filled = scene.fill().values()
    expect(filled['file']).toBe('')
    expect(filled['today']).toMatch(/^\d{4}-\d\d-\d\d$/u)
  })

  it('copies the text with what was filled in, says so, notes what it was for, and closes', async () => {
    const id = await pendingOn('Review {{file}} for {{issue}}')
    const fill = scene.fill()
    fill.values({ file: 'main.go', issue: '' })
    await fill.copyFilled()
    expect(scene.desk.copied).toEqual(['Review main.go for {{issue}}'])
    expect(scene.desk.notices).toEqual([textOf('snippetFillDialog.copied', { name: 'Review' })])
    expect(scene.desk.lastFill).toEqual({ snippetId: id })
    expect(scene.library.state().pendingFill).toBeNull()
  })

  it('closes without copying', async () => {
    await pendingOn('Review {{file}}')
    scene.fill().close()
    expect(scene.library.state().pendingFill).toBeNull()
    expect(scene.desk.copied).toEqual([])
  })

  it('is an unnamed snippet with no blanks when nothing is pending', () => {
    const fill = scene.fill()
    expect(fill.name).toBe('snippet')
    expect(fill.vars).toEqual([])
    expect(fill.values()).toEqual({})
  })
})

describe('a comparison made of snippets', () => {
  it('follows a side’s snippet when its content is edited', async () => {
    const id = await scene.library.create({ name: 'config', content: 'v1', language: 'plaintext' })
    scene.desk.sides.left = id
    scene.followSnippets()
    await scene.library.update(id, { name: 'config', content: 'v2' })
    await scene.untilSettled()
    expect(scene.desk.received).toEqual([
      { side: 'left', source: { path: null, name: 'Config', content: 'v2', snippetId: id } }
    ])
  })

  it('follows a rename too, since the name is the side’s label, and both sides at once', async () => {
    const first = await scene.library.create({ name: 'one', content: 'a', language: 'plaintext' })
    const second = await scene.library.create({ name: 'two', content: 'b', language: 'plaintext' })
    scene.desk.sides.left = first
    scene.desk.sides.right = second
    scene.followSnippets()
    await scene.library.update(second, { name: 'renamed', content: 'b' })
    await scene.untilSettled()
    expect(scene.desk.received.map((taken) => [taken.side, taken.source['name']])).toEqual([
      ['left', 'One'],
      ['right', 'Renamed']
    ])
  })

  it('stands as it is when nothing of its snippets changed, or when one is deleted', async () => {
    const id = await scene.library.create({ name: 'config', content: 'v1' })
    const other = await scene.library.create({ name: 'other', content: 'x' })
    scene.desk.sides.right = id
    scene.followSnippets()
    await scene.library.update(other, { name: 'other', content: 'y' })
    scene.library.remove(id ?? '')
    await scene.untilSettled()
    expect(scene.desk.received).toEqual([])
  })

  it('never takes in a snippet that has since been marked secret', async () => {
    const id = await scene.library.create({ name: 'config', content: 'v1' })
    scene.desk.sides.left = id
    scene.followSnippets()
    await scene.library.update(id, { name: 'config', content: 'v2', isSecret: true })
    await scene.untilSettled()
    expect(scene.desk.received).toEqual([])
  })
})

describe('warming the diagram renderer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('happens once, as soon as the library holds a diagram', async () => {
    await scene.library.create({ name: 'flow', content: DIAGRAM, language: 'mermaid' })
    scene.watchForDiagrams()
    await vi.advanceTimersByTimeAsync(IDLE_MS)
    expect(scene.desk.warmUps).toBe(1)
  })

  it('waits for the first diagram, and does not happen for a library with none', async () => {
    await scene.library.create({ name: 'note', content: 'plain', language: 'plaintext' })
    scene.watchForDiagrams()
    await vi.advanceTimersByTimeAsync(IDLE_MS)
    expect(scene.desk.warmUps).toBe(0)
    await scene.library.create({ name: 'flow', content: DIAGRAM, language: 'mermaid' })
    await scene.library.create({ name: 'flow two', content: DIAGRAM, language: 'mermaid' })
    await vi.advanceTimersByTimeAsync(IDLE_MS)
    expect(scene.desk.warmUps).toBe(1)
  })
})
