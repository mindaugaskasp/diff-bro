// Renderer memory only: a tool closed by a stray click keeps what was typed
// until relaunch. Keyed by tool id and field, as in json.input.
export const TOOL_DRAFTS = new Map<string, string>()
