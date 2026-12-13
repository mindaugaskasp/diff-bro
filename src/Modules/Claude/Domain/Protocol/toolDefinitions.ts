import type { Scope } from '../Grant/Grant'

type Schema = Readonly<Record<string, unknown>>

export interface ToolDefinition {
  readonly name: string
  // The scope that must be on for the tool to be listed or called.
  readonly scope: Scope
  readonly description: string
  readonly inputSchema: Schema
}

const FILTER: Schema = {
  type: 'object',
  properties: {
    query: { type: 'string', description: 'Case-insensitive match on the name' },
    tags: { type: 'array', items: { type: 'string' }, description: 'Every tag must be present' }
  }
}

const NOTE: Schema = {
  type: 'string',
  description: 'Why you are proposing this; shown to the user beside Accept'
}

const text = { type: 'string' }

const READING_TOOLS: readonly ToolDefinition[] = [
  {
    name: 'list_snippets',
    scope: 'snippets',
    description: "List the user's DiffBro snippets (names, tags, language; no contents).",
    inputSchema: FILTER
  },
  {
    name: 'get_snippet',
    scope: 'snippets',
    description: 'Read one snippet by id.',
    inputSchema: { type: 'object', properties: { id: text }, required: ['id'] }
  },
  {
    name: 'list_saved_diffs',
    scope: 'diffs',
    description: "List the user's saved comparisons (names, tags, dates; no contents).",
    inputSchema: FILTER
  },
  {
    name: 'get_saved_diff',
    scope: 'diffs',
    description: 'Read one saved comparison: both sides, or a unified diff.',
    inputSchema: {
      type: 'object',
      properties: { id: text, format: { enum: ['sides', 'unified'] } },
      required: ['id']
    }
  },
  {
    name: 'compare_texts',
    scope: 'compare',
    description: 'Unified diff of two texts, with line counts. Reads and stores nothing.',
    inputSchema: {
      type: 'object',
      properties: { left: text, right: text },
      required: ['left', 'right']
    }
  }
]

const PROPOSE_COMPARISON: ToolDefinition = {
  name: 'propose_comparison',
  scope: 'proposeDiffs',
  description:
    'Offer a two-sided comparison to the user. It waits in DiffBro until they review it.',
  inputSchema: {
    type: 'object',
    properties: { name: text, left: text, right: text, note: NOTE },
    required: ['name', 'left', 'right']
  }
}

// The languages offered are the editor's own, so they arrive from outside.
function proposeSnippet(languages: readonly string[]): ToolDefinition {
  return {
    name: 'propose_snippet',
    scope: 'proposeSnippets',
    description:
      'Offer a snippet to the user. It waits in DiffBro until they accept or discard it. A curl command is language curl, not shell: only curl runs.',
    inputSchema: {
      type: 'object',
      properties: {
        name: text,
        content: text,
        language: { enum: [...languages] },
        tags: { type: 'array', items: text },
        note: NOTE
      },
      required: ['name', 'content']
    }
  }
}

// Every tool a client may be told of. None writes the library: they read,
// compare or propose.
export function toolDefinitions(languages: readonly string[]): ToolDefinition[] {
  return [...READING_TOOLS, proposeSnippet(languages), PROPOSE_COMPARISON]
}
