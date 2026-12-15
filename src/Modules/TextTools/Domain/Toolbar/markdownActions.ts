import type { ToolbarAction } from './ToolbarAction'

// In display order. Only what the Markdown preview renders is offered, so the
// toolbar and the preview never disagree.
export const MARKDOWN_ACTIONS: readonly ToolbarAction[] = [
  { id: 'bold', labelKey: 'markup.bold', syntax: '**text**', icon: 'bold' },
  { id: 'italic', labelKey: 'markup.italic', syntax: '*text*', icon: 'italic' },
  { id: 'strike', labelKey: 'markup.strikethrough', syntax: '~~text~~', icon: 'strikethrough' },
  { id: 'code', labelKey: 'markup.inlineCode', syntax: '`text`', icon: 'code' },
  { id: 'h1', labelKey: 'markup.heading1', syntax: '#', text: 'H1' },
  { id: 'h2', labelKey: 'markup.heading2', syntax: '##', text: 'H2' },
  { id: 'h3', labelKey: 'markup.heading3', syntax: '###', text: 'H3' },
  { id: 'bullet', labelKey: 'markup.bulletList', syntax: '- item', icon: 'list' },
  { id: 'numbered', labelKey: 'markup.numberedList', syntax: '1. item', icon: 'list-ordered' },
  { id: 'task', labelKey: 'markup.taskList', syntax: '- [ ] item', icon: 'check-square' },
  { id: 'indent', labelKey: 'markup.indent', syntax: '  - item', icon: 'indent' },
  { id: 'outdent', labelKey: 'markup.outdent', syntax: '- item', icon: 'outdent' },
  { id: 'quote', labelKey: 'markup.quote', syntax: '> text', icon: 'quote' },
  { id: 'table', labelKey: 'markup.table', syntax: '| a | b |', icon: 'table' },
  { id: 'codeblock', labelKey: 'markup.codeBlock', syntax: '```', icon: 'braces' },
  { id: 'link', labelKey: 'markup.link', syntax: '[text](url)', icon: 'link' }
]
