import type { Grant } from '../Domain/Grant/Grant'
import { InputError } from '../Domain/Input/InputError'
import type { ToolDefinition } from '../Domain/Protocol/toolDefinitions'
import type { Asking } from './Asking'
import { refusalAnswer } from './refusalAnswer'
import type { ToolAnswer } from './ToolAnswer'
import type { Runner } from './toolRunners'

export interface Called {
  readonly answer: ToolAnswer
  readonly touched: string | null
}

type Told = Pick<ToolDefinition, 'name' | 'description' | 'inputSchema'>

const SCOPE_OFF: Called = {
  answer: refusalAnswer('This is turned off in DiffBro Settings → Integrations.'),
  touched: null
}

function ran(runner: Runner, args: unknown, asking: Asking): Called {
  try {
    const { answer, touched = null } = runner(args, asking)
    return { answer, touched }
  } catch (fault) {
    if (fault instanceof InputError) return { answer: refusalAnswer(fault.message), touched: null }
    throw fault
  }
}

// The tools a Claude client may be told of and call, each under the scope it needs.
export class ToolService {
  public constructor(
    private readonly definitions: readonly ToolDefinition[],
    private readonly runners: ReadonlyMap<string, Runner>
  ) {}

  // Only the tools whose scope is on are told to the client at all.
  public toolsFor(grant: Grant): Told[] {
    return this.definitions
      .filter((tool) => grant.scopes[tool.scope])
      .map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))
  }

  public call(name: string, args: unknown, asking: Asking): Called {
    const tool = this.definitions.find((definition) => definition.name === name)
    const runner = this.runners.get(name)
    if (!tool || !runner) return { answer: refusalAnswer(`Unknown tool: ${name}`), touched: null }
    return asking.grant.scopes[tool.scope] ? ran(runner, args, asking) : SCOPE_OFF
  }
}
