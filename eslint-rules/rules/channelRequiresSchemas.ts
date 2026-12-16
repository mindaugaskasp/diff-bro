import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils'
import { createRule } from '../support/createRule.ts'

export interface AdapterOptions {
  readonly adapters: readonly string[]
}

const RAW_IPC: ReadonlyMap<string, readonly string[]> = new Map([
  ['ipcMain', ['handle', 'handleOnce', 'on', 'once']],
  ['ipcRenderer', ['invoke', 'send', 'sendSync', 'on', 'once']]
])

function nameOf(node: TSESTree.Node): string | undefined {
  if (node.type === AST_NODE_TYPES.Identifier) return node.name
  if (node.type !== AST_NODE_TYPES.MemberExpression) return undefined
  return node.property.type === AST_NODE_TYPES.Identifier ? node.property.name : undefined
}

export const channelRequiresSchemas = createRule<[AdapterOptions], 'rawIpc'>({
  meta: {
    type: 'problem',
    messages: {
      rawIpc:
        '{{owner}}.{{method}} bypasses the channel schemas. Define a channel and register a route; only the App adapters touch Electron IPC.'
    },
    schema: [
      {
        type: 'object',
        properties: { adapters: { type: 'array', items: { type: 'string' } } },
        required: ['adapters'],
        additionalProperties: false
      }
    ],
    defaultOptions: [{ adapters: [] }]
  },
  create(context, [{ adapters }]) {
    const filename = context.filename.replaceAll('\\', '/')
    if (adapters.some((adapter) => filename.endsWith(adapter))) return {}
    const check = (node: TSESTree.MemberExpression): void => {
      const owner = nameOf(node.object)
      const method = nameOf(node)
      if (owner === undefined || method === undefined) return
      if (!(RAW_IPC.get(owner) ?? []).includes(method)) return
      context.report({ node, messageId: 'rawIpc', data: { owner, method } })
    }
    return { MemberExpression: check }
  }
})
