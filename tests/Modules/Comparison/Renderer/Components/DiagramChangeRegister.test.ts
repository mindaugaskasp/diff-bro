import { describe, expect, it } from 'vitest'
import DiagramChangeRegister from '../../../../../src/Modules/Comparison/Renderer/Components/DiagramChangeRegister.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import type { EdgeRow } from '../../../../../src/Modules/Comparison/Domain/Diagram/EdgeRow'
import type { NodeRow } from '../../../../../src/Modules/Comparison/Domain/Diagram/NodeRow'

const NODES: NodeRow[] = [
  { id: 'a', label: 'Orders', status: 'added' },
  { id: 'b', label: '', status: 'removed' },
  { id: 'c', label: 'Ledger', status: 'changed', was: 'Book' },
  { id: 'd', label: 'Audit', status: 'renamed', wasId: 'x' },
  { id: 'e', label: 'Same', status: 'changed' },
  { id: 'f', label: 'Moved', status: 'renamed' }
]
const EDGES: EdgeRow[] = [
  { start: 'a', end: 'c', label: '', status: 'added' },
  { start: 'gone', end: 'b', label: '', status: 'removed' }
]

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

describe('DiagramChangeRegister', () => {
  it('lists the nodes that changed, each marked, with what it was', () => {
    const register = mountComponent(DiagramChangeRegister, { nodes: NODES, edges: [] })
    expect(textOf(register.find('.reghead'))).toBe('Nodes6')
    const rows = register.findAll('.regrow').map((row) => `${row.className}|${textOf(row)}`)
    expect(rows).toEqual([
      'regrow add|+Orders',
      'regrow del|−b',
      'regrow chg|±Ledgerwas “Book”',
      'regrow chg|±Auditwas x',
      'regrow chg|±Same',
      'regrow chg|±Movedwas'
    ])
  })

  it('lists the edges by the names of their ends, or their ids where none is known', () => {
    const register = mountComponent(DiagramChangeRegister, { nodes: [], edges: EDGES })
    expect(register.findAll('.reghead').map((head) => textOf(head))).toEqual(['Edges2'])
    const edges = register.findAll('.regrow .rname').map((name) => textOf(name))
    expect(edges).toEqual(['a → c', 'gone → b'])
  })

  it('names the ends of an edge by their labels', () => {
    const register = mountComponent(DiagramChangeRegister, { nodes: NODES, edges: EDGES })
    expect(textOf(register.findAll('.regrow .rname').at(-2) ?? register.root)).toBe(
      'Orders → Ledger'
    )
  })
})
