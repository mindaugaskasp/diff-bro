import type { Reply, Session } from './subject'

let nextId = 0

// A request, and the reply it is owed.
export async function request(session: Session, method: string, params?: unknown): Promise<Reply> {
  nextId += 1
  const reply = await session.send({ jsonrpc: '2.0', id: nextId, method, params })
  if (!reply) throw new Error(`no reply to ${method}`)
  return reply
}

export interface ToolAnswer {
  readonly text: string
  readonly isError: boolean
}

function textOf(reply: Reply): string {
  const content = reply.result?.['content']
  const first: unknown = Array.isArray(content) ? content[0] : null
  return typeof first === 'object' && first !== null && 'text' in first ? String(first.text) : ''
}

export async function call(session: Session, name: string, args?: unknown): Promise<ToolAnswer> {
  const reply = await request(session, 'tools/call', { name, arguments: args })
  return { text: textOf(reply), isError: reply.result?.['isError'] === true }
}

// What a tool answered, parsed: tools answer in JSON text.
export async function told(session: Session, name: string, args?: unknown): Promise<unknown> {
  const answer = await call(session, name, args)
  if (answer.isError) throw new Error(answer.text)
  return JSON.parse(answer.text)
}

type Fields = Readonly<Record<string, unknown>>

function fieldsOf(found: unknown): Fields {
  return typeof found === 'object' && found !== null ? { ...found } : {}
}

// A tool's answer as one record, or as a list of them.
export async function toldFields(session: Session, name: string, args?: unknown): Promise<Fields> {
  return fieldsOf(await told(session, name, args))
}

export async function toldRows(session: Session, name: string, args?: unknown): Promise<Fields[]> {
  const rows = await told(session, name, args)
  return Array.isArray(rows) ? rows.map(fieldsOf) : []
}

async function rowsOf(session: Session, method: string, key: string): Promise<Fields[]> {
  const found = (await request(session, method)).result?.[key]
  return Array.isArray(found) ? found.map(fieldsOf) : []
}

export async function toolNames(session: Session): Promise<string[]> {
  return (await rowsOf(session, 'tools/list', 'tools')).map((tool) => String(tool['name']))
}

export async function resourceUris(session: Session): Promise<string[]> {
  const resources = await rowsOf(session, 'resources/list', 'resources')
  return resources.map((resource) => String(resource['uri']))
}
