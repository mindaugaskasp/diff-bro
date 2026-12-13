import { InputError } from '../Domain/Input/InputError'
import { parseCompare } from '../Domain/Input/parseCompare'
import { parseComparisonProposal } from '../Domain/Proposal/parseComparisonProposal'
import { parseFilter } from '../Domain/Input/parseFilter'
import { parseFormat } from '../Domain/Input/parseFormat'
import { parseId } from '../Domain/Input/parseId'
import { parseSnippetProposal } from '../Domain/Proposal/parseSnippetProposal'
import type { Vocabulary } from '../Domain/Input/Vocabulary'
import { jsonAnswer } from './jsonAnswer'
import type { LibraryService } from './LibraryService'
import type { Comparison, Differ, Labels } from './Ports/Differ'
import { refusalAnswer } from './refusalAnswer'
import type { Asking } from './Asking'
import type { ToolAnswer } from './ToolAnswer'

interface Ran {
  readonly answer: ToolAnswer
  // The name of the one thing the call read or proposed, for the activity log.
  readonly touched?: string
}

export type Runner = (args: unknown, asking: Asking) => Ran

export interface RunnerDeps {
  readonly library: LibraryService
  readonly differ: Differ
  readonly vocabulary: Vocabulary
}

const NOT_SHARED = refusalAnswer('No such item, or it is not shared with Claude.')
const INBOX_FULL = refusalAnswer('The DiffBro inbox is full; ask the user to review it first.')

interface TwoSides {
  readonly left: string
  readonly right: string
  readonly labels?: Labels
}

function comparisonOf(differ: Differ, { left, right, labels }: TwoSides): Comparison {
  const comparison = differ(left, right, labels)
  if (comparison) return comparison
  throw new InputError('Too many lines to compare here; open it in DiffBro')
}

function proposalAnswer(id: string | null): ToolAnswer {
  if (id === null) return INBOX_FULL
  return jsonAnswer({ proposalId: id, status: 'waiting for the user to review it in DiffBro' })
}

function snippetRowsRunner({ library, vocabulary }: RunnerDeps): Runner {
  return (args) => ({ answer: jsonAnswer(library.snippetRows(parseFilter(args, vocabulary))) })
}

function snippetRunner({ library, vocabulary }: RunnerDeps): Runner {
  return (args, { key }) => {
    const found = library.snippet(key, parseId(args, vocabulary))
    return found ? { answer: jsonAnswer(found), touched: found.name } : { answer: NOT_SHARED }
  }
}

function diffRowsRunner({ library, vocabulary }: RunnerDeps): Runner {
  return (args, { now }) => ({
    answer: jsonAnswer(library.diffRows(now, parseFilter(args, vocabulary)))
  })
}

// A saved comparison reads as its two sides, or as their unified diff.
function diffRunner({ library, differ, vocabulary }: RunnerDeps): Runner {
  return (args, { key, now }) => {
    const format = parseFormat(args)
    const found = library.diff(key, parseId(args, vocabulary), now)
    if (!found) return { answer: NOT_SHARED }
    const { left, right } = found.sides
    const labels = { leftLabel: left.name, rightLabel: right.name }
    const view =
      format === 'sides'
        ? found.sides
        : comparisonOf(differ, { left: left.text, right: right.text, labels })
    return { answer: jsonAnswer({ name: found.name, ...view }), touched: found.name }
  }
}

function compareRunner({ differ, vocabulary }: RunnerDeps): Runner {
  return (args) => ({ answer: jsonAnswer(comparisonOf(differ, parseCompare(args, vocabulary))) })
}

// A proposal is all a tool can leave behind: it waits for the user in the inbox.
function proposeSnippetRunner({ vocabulary }: RunnerDeps): Runner {
  return (args, { propose }) => {
    const body = parseSnippetProposal(args, vocabulary)
    return { answer: proposalAnswer(propose('snippet', { ...body })), touched: body.name }
  }
}

function proposeComparisonRunner({ vocabulary }: RunnerDeps): Runner {
  return (args, { propose }) => {
    const body = parseComparisonProposal(args, vocabulary)
    return { answer: proposalAnswer(propose('comparison', { ...body })), touched: body.name }
  }
}

// What each tool does, by its name.
export function toolRunners(deps: RunnerDeps): ReadonlyMap<string, Runner> {
  return new Map([
    ['list_snippets', snippetRowsRunner(deps)],
    ['get_snippet', snippetRunner(deps)],
    ['list_saved_diffs', diffRowsRunner(deps)],
    ['get_saved_diff', diffRunner(deps)],
    ['compare_texts', compareRunner(deps)],
    ['propose_snippet', proposeSnippetRunner(deps)],
    ['propose_comparison', proposeComparisonRunner(deps)]
  ])
}
