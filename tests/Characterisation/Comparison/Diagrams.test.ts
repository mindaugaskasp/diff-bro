import { describe, expect, it } from 'vitest'
import {
  type EdgeRow,
  type Graph,
  type GraphEdge,
  type GraphNode,
  type NodeRow,
  type Status,
  diagramDiff,
  diagramModel,
  focusedDiff,
  unionSource
} from './diagramSubject'

const node = (id: string, label = id, parentId: string | null = null): GraphNode => ({
  id,
  label,
  shape: null,
  isGroup: false,
  parentId
})

const edge = (start: string, end: string, label = ''): GraphEdge => ({ start, end, label })

const graph = (nodes: GraphNode[], edges: GraphEdge[] = []): Graph => ({
  type: 'flowchart-v2',
  nodes,
  edges
})

const marks = (rows: readonly (NodeRow | EdgeRow)[]): string[] =>
  rows.map((row) =>
    'id' in row ? `${row.id}:${row.status}` : `${row.start}>${row.end}:${row.status}`
  )

const markedNode = (id: string, status: Status = 'same'): NodeRow => ({ ...node(id), status })

const statusEdge = (start: string, end: string, status: Status = 'same'): EdgeRow => ({
  ...edge(start, end),
  status
})

const CHAIN = ['A', 'B', 'C', 'D', 'E', 'F', 'G']

const chainWith = (changedId: string | null): { nodes: NodeRow[]; edges: EdgeRow[] } => ({
  nodes: CHAIN.map((id) => markedNode(id, id === changedId ? 'changed' : 'same')),
  edges: CHAIN.slice(1).map((id, place) => statusEdge(CHAIN[place] ?? '', id))
})

const graphOf = async (text: string): Promise<Graph> => {
  const told = await diagramModel(text)
  if (!told || 'error' in told) throw new Error('not a graph')
  return told
}

const focusedIds = (radius?: number): string[] =>
  focusedDiff(chainWith('D'), radius).nodes.map((row) => row.id)

const writtenLabel = (label: string): string =>
  unionSource({ nodes: [{ ...node('A', label), status: 'same' }], edges: [] }).split('\n')[1] ?? ''

const faultOf = async (text: unknown): Promise<string | null> => {
  const told = await diagramModel(text)
  return told && 'error' in told ? told.error : null
}

describe('a Mermaid source as a graph', () => {
  it('reads a flowchart into its nodes and edges', async () => {
    expect(
      await diagramModel('flowchart TD\n  A[Start] --> B{Ok?}\n  B -- yes --> C[Ship]\n')
    ).toEqual({
      type: 'flowchart-v2',
      nodes: [
        { id: 'A', label: 'Start', shape: 'squareRect', isGroup: false, parentId: null },
        { id: 'B', label: 'Ok?', shape: 'diamond', isGroup: false, parentId: null },
        { id: 'C', label: 'Ship', shape: 'squareRect', isGroup: false, parentId: null }
      ],
      edges: [
        { start: 'A', end: 'B', label: '' },
        { start: 'B', end: 'C', label: 'yes' }
      ]
    })
  })

  it('carries the group a node sits in', async () => {
    const told = await graphOf('flowchart TD\n  subgraph g1\n    A --> B\n  end\n')
    expect(told.nodes.map((row) => [row.id, row.isGroup, row.parentId])).toEqual(
      expect.arrayContaining([
        ['g1', true, null],
        ['A', false, 'g1'],
        ['B', false, 'g1']
      ])
    )
  })

  it('reads a state diagram and a class diagram the same way', async () => {
    const states = await graphOf('stateDiagram-v2\n  [*] --> Idle\n  Idle --> Busy: go\n')
    expect(states.type).toBe('stateDiagram')
    expect(states.edges).toContainEqual({ start: 'Idle', end: 'Busy', label: 'go' })
    const classes = await graphOf('classDiagram\n  Animal <|-- Dog\n')
    expect(classes.type).toBe('classDiagram')
    expect(classes.nodes.map((row) => row.id).toSorted()).toEqual(['Animal', 'Dog'])
    expect(classes.edges).toHaveLength(1)
  })

  it('names an entity by its name, and not by the order it was parsed in', async () => {
    const one = await graphOf('erDiagram\n  CUSTOMER ||--o{ ORDER : places\n')
    const two = await graphOf(
      'erDiagram\n  NEW ||--o{ THING : x\n  CUSTOMER ||--o{ ORDER : places\n'
    )
    expect(one.type).toBe('er')
    expect(one.nodes.map((row) => row.id).toSorted()).toEqual(['CUSTOMER', 'ORDER'])
    expect(one.edges).toEqual([{ start: 'CUSTOMER', end: 'ORDER', label: 'places' }])
    expect(two.nodes.map((row) => row.id).toSorted()).toEqual(['CUSTOMER', 'NEW', 'ORDER', 'THING'])
  })

  it('says why a source could not be read, in four hundred characters at most', async () => {
    expect(await faultOf('flowchart TD\n  A -->\n')).toMatch(/^Parse error/u)
    const long = await faultOf(`flowchart TD\n  A --> ${'%'.repeat(2000)}\n  B -->`)
    expect(long?.length).toBeLessThanOrEqual(400)
    for (const odd of ['', 'just some prose', null, undefined]) {
      expect(typeof (await faultOf(odd))).toBe('string')
    }
  })

  it('has no graph for a kind of diagram that keeps a model of its own', async () => {
    expect(await diagramModel('sequenceDiagram\n  A->>B: hi\n')).toBeNull()
    expect(await diagramModel('pie\n  "a" : 10\n')).toBeNull()
  })
})

describe('what differs between two graphs', () => {
  it('is nothing between a graph and itself', () => {
    const same = graph([node('A'), node('B')], [edge('A', 'B')])
    expect(diagramDiff(same, same)).toEqual({
      nodes: [
        { ...node('A'), status: 'same' },
        { ...node('B'), status: 'same' }
      ],
      edges: [{ ...edge('A', 'B'), status: 'same' }],
      counts: { added: 0, removed: 0, changed: 0, renamed: 0, same: 3 }
    })
  })

  it('lists the after side first, then what went, and counts each status', () => {
    const told = diagramDiff(
      graph([node('A', 'Start'), node('B')], [edge('A', 'B')]),
      graph([node('A', 'Begin'), node('C')], [edge('A', 'C')])
    )
    expect(told.nodes).toEqual([
      { ...node('A', 'Begin'), status: 'changed', was: 'Start' },
      { ...node('C'), status: 'added' },
      { ...node('B'), status: 'removed' }
    ])
    expect(marks(told.edges)).toEqual(['A>C:added', 'A>B:removed'])
    expect(told.counts).toEqual({ added: 2, removed: 2, changed: 1, renamed: 0, same: 0 })
  })

  it('calls a node moved to another group changed, with the group it was in', () => {
    const told = diagramDiff(graph([node('A', 'A', 'g1')]), graph([node('A', 'A', 'g2')]))
    expect(told.nodes).toEqual([
      { ...node('A', 'A', 'g2'), status: 'changed', was: 'A', wasParent: 'g1' }
    ])
    const bare = diagramDiff(graph([{ id: 'A', label: 'A' }]), graph([node('A')]))
    expect(marks(bare.nodes)).toEqual(['A:same'])
  })

  it('calls an edge with another label changed, and one that points elsewhere gone and come', () => {
    const relabelled = diagramDiff(
      graph([node('A'), node('B')], [edge('A', 'B', 'yes')]),
      graph([node('A'), node('B')], [edge('A', 'B', 'no')])
    )
    expect(relabelled.edges).toEqual([{ ...edge('A', 'B', 'no'), status: 'changed', was: 'yes' }])
    const repointed = diagramDiff(
      graph([node('B'), node('D'), node('E')], [edge('B', 'D', 'no')]),
      graph([node('B'), node('D'), node('E')], [edge('B', 'E', 'no')])
    )
    expect(marks(repointed.edges)).toEqual(['B>E:added', 'B>D:removed'])
  })

  it('keeps two edges apart whose ends would read alike run together', () => {
    const told = diagramDiff(graph([], [edge('AB', 'C')]), graph([], [edge('A', 'BC')]))
    expect(marks(told.edges)).toEqual(['A>BC:added', 'AB>C:removed'])
  })

  it('pairs a node that went with one that came under the same label as one rename', () => {
    const told = diagramDiff(
      graph([node('A', 'Start'), node('K', 'Keep')]),
      graph([node('K', 'Keep'), node('Begin', 'Start')])
    )
    expect(told.nodes).toEqual([
      { ...node('K', 'Keep'), status: 'same' },
      { ...node('Begin', 'Start'), status: 'renamed', wasId: 'A' }
    ])
    expect(told.counts).toEqual({ added: 0, removed: 0, changed: 0, renamed: 1, same: 1 })
  })

  it('does not pair where the labels differ, or a label picks out more than one', () => {
    expect(
      marks(diagramDiff(graph([node('A', 'Start')]), graph([node('B', 'Finish')])).nodes)
    ).toEqual(['B:added', 'A:removed'])
    const twice = [node('A', 'Task'), node('B', 'Task')]
    expect(
      marks(diagramDiff(graph(twice), graph([node('X', 'Task'), node('Y', 'Task')])).nodes)
    ).toEqual(['X:added', 'Y:added', 'A:removed', 'B:removed'])
    expect(
      marks(diagramDiff(graph([...twice, node('C', 'Task')]), graph([node('X', 'Task')])).nodes)
    ).toEqual(['X:added', 'A:removed', 'B:removed', 'C:removed'])
    expect(
      marks(
        diagramDiff(graph([node('A', 'Task')]), graph([node('X', 'Task'), node('Y', 'Task')])).nodes
      )
    ).toEqual(['X:added', 'Y:added', 'A:removed'])
  })

  it('reads a missing side as an empty graph', () => {
    expect(diagramDiff(null, graph([node('A')])).counts.added).toBe(1)
    expect(diagramDiff(graph([node('A')]), null).counts.removed).toBe(1)
    expect(diagramDiff(null, null)).toEqual({
      nodes: [],
      edges: [],
      counts: { added: 0, removed: 0, changed: 0, renamed: 0, same: 0 }
    })
  })
})

describe('the part of a diff kept in focus', () => {
  it('is what changed and as many hops around it as asked, one by default', () => {
    expect(focusedIds(0)).toEqual(['D'])
    expect(focusedIds(1)).toEqual(['C', 'D', 'E'])
    expect(focusedIds()).toEqual(['C', 'D', 'E'])
    expect(focusedIds(2)).toEqual(['B', 'C', 'D', 'E', 'F'])
    expect(focusedIds(-3)).toEqual(['D'])
    expect(focusedIds(99)).toEqual(CHAIN)
  })

  it('says how many nodes it left out, and keeps only the edges between what stayed', () => {
    const told = focusedDiff(chainWith('D'), 1)
    expect(told.hiddenCount).toBe(4)
    expect(marks(told.edges)).toEqual(['C>D:same', 'D>E:same'])
    expect(focusedDiff(chainWith('D'), 0)).toMatchObject({ hiddenCount: 6, edges: [] })
  })

  it('takes added, removed and renamed for changes, and leaves out nothing when all changed', () => {
    const mixed = {
      nodes: [
        markedNode('A'),
        markedNode('B', 'renamed'),
        markedNode('C', 'removed'),
        markedNode('D', 'added')
      ],
      edges: []
    }
    expect(marks(focusedDiff(mixed, 0).nodes)).toEqual(['B:renamed', 'C:removed', 'D:added'])
    const all = { nodes: CHAIN.map((id) => markedNode(id, 'added')), edges: [] }
    expect(focusedDiff(all, 0).hiddenCount).toBe(0)
  })

  it('shows the whole diagram, untouched, where nothing changed', () => {
    const calm = chainWith(null)
    const told = focusedDiff(calm, 1)
    expect(told.nodes).toBe(calm.nodes)
    expect(told.edges).toBe(calm.edges)
    expect(told.hiddenCount).toBe(0)
    expect(focusedDiff(null)).toEqual({ nodes: [], edges: [], hiddenCount: 0 })
  })
})

describe('one source that draws both revisions', () => {
  it('writes each node with its status as a class, and each edge in the link that says its status', () => {
    const diff = {
      nodes: [
        markedNode('A'),
        { ...node('C', 'New'), status: 'added' as const },
        markedNode('B', 'removed')
      ],
      edges: [
        statusEdge('A', 'C', 'added'),
        statusEdge('A', 'B', 'removed'),
        { ...edge('A', 'A', 'loop'), status: 'changed' as const },
        statusEdge('B', 'C')
      ]
    }
    expect(unionSource(diff, 'flowchart-v2')).toBe(
      [
        'flowchart TD',
        '  A["A"]:::same',
        '  C["New"]:::added',
        '  B["B"]:::removed',
        '  A ==> C',
        '  A -.-> B',
        '  A -- loop --> A',
        '  B --> C',
        ''
      ].join('\n')
    )
  })

  it('keeps an edge label inside the link of its status', () => {
    const edges = [
      { ...edge('A', 'C', 'yes'), status: 'added' as const },
      { ...edge('A', 'B', 'yes'), status: 'removed' as const }
    ]
    expect(unionSource({ nodes: [], edges }).split('\n').slice(1, 3)).toEqual([
      '  A == yes ==> C',
      '  A -. yes .-> B'
    ])
  })

  it('says what a changed node was called', () => {
    const changed = { ...node('A', 'Begin'), status: 'changed' as const, was: 'Start' }
    expect(unionSource({ nodes: [changed, { ...changed, was: '' }], edges: [] }, 'er')).toBe(
      'flowchart TD\n  A["Begin  was: Start"]:::changed\n  A["Begin"]:::changed\n'
    )
  })

  it('is a flowchart whatever the diagram was, and only a header for nothing', () => {
    expect(unionSource(null)).toBe('flowchart TD\n')
    expect(unionSource({ nodes: [], edges: [] }, 'stateDiagram')).toBe('flowchart TD\n')
    expect(unionSource({ nodes: [], edges: [] }, 'unheard-of')).toBe('flowchart TD\n')
  })

  it('writes an id as a bare word, and never a class definition', () => {
    const told = unionSource({
      nodes: [markedNode('my node-1'), markedNode('')],
      edges: [statusEdge('a.b', 'c d')]
    })
    expect(told).toBe(
      'flowchart TD\n  my_node_1["my node-1"]:::same\n  n[""]:::same\n  a_b --> c_d\n'
    )
    expect(told).not.toMatch(/classDef/iu)
  })

  it('strips from a label whatever could open a directive, a statement or a shape', () => {
    expect(writtenLabel('x\r\n classDef evil fill:#f00')).toBe(
      '  A["x  classDef evil fill:#f00"]:::same'
    )
    expect(writtenLabel('%%{init: {"theme":"dark"}}%%')).toBe(
      '  A["init:  #quot;theme#quot;:#quot;dark#quot;"]:::same'
    )
    expect(writtenLabel('a --> EVIL[pwned]')).toBe('  A["a    EVIL pwned"]:::same')
    expect(writtenLabel('a --- b -- c - d')).toBe('  A["a   b   c - d"]:::same')
    expect(writtenLabel('<b>|x|</b>;(y)')).toBe('  A["b  x  /b   y"]:::same')
    expect(writtenLabel('x'.repeat(300))).toBe(`  A["${'x'.repeat(200)}"]:::same`)
  })

  it('emits a source Mermaid reads back as the same graph, whatever a label holds', async () => {
    const before = await graphOf('flowchart TD\n  A[Before] -- yes --> B[Ok]\n')
    for (const label of [
      'x\n classDef evil fill:#f00',
      'a --> EVIL[pwned]',
      'he said #quot;hi#quot; (and) {this}'
    ]) {
      const after = await graphOf(`flowchart TD\n  A["${label}"] -- yes --> B[Ok]\n  A --> C\n`)
      const back = await graphOf(unionSource(diagramDiff(before, after), after.type))
      expect(back.nodes.map((row) => row.id)).toEqual(['A', 'B', 'C'])
      expect(marks(back.edges.map((row) => ({ ...row, status: 'same' as const })))).toEqual([
        'A>B:same',
        'A>C:same'
      ])
      expect(back.edges[0]?.label).toBe('yes')
    }
  })
})
