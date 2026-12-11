import type { ToolbarAction } from './ToolbarAction'

// In display order.
export const JIRA_ACTIONS: readonly ToolbarAction[] = [
  { id: 'bold', labelKey: 'markup.bold', syntax: '*text*', icon: 'bold' },
  { id: 'italic', labelKey: 'markup.italic', syntax: '_text_', icon: 'italic' },
  { id: 'underline', labelKey: 'markup.underline', syntax: '+text+', icon: 'underline' },
  { id: 'strike', labelKey: 'markup.strikethrough', syntax: '-text-', icon: 'strikethrough' },
  { id: 'code', labelKey: 'markup.inlineMonospace', syntax: '{{text}}', icon: 'code' },
  { id: 'h1', labelKey: 'markup.heading1', syntax: 'h1.', text: 'H1' },
  { id: 'h2', labelKey: 'markup.heading2', syntax: 'h2.', text: 'H2' },
  { id: 'h3', labelKey: 'markup.heading3', syntax: 'h3.', text: 'H3' },
  { id: 'bullet', labelKey: 'markup.bulletList', syntax: '* item', icon: 'list' },
  { id: 'numbered', labelKey: 'markup.numberedList', syntax: '# item', icon: 'list-ordered' },
  { id: 'indent', labelKey: 'markup.indent', syntax: '** item', icon: 'indent' },
  { id: 'outdent', labelKey: 'markup.outdent', syntax: '* item', icon: 'outdent' },
  { id: 'quote', labelKey: 'markup.quote', syntax: 'bq.', icon: 'quote' },
  { id: 'table', labelKey: 'markup.table', syntax: '||a||b||', icon: 'table' },
  { id: 'codeblock', labelKey: 'markup.codeBlock', syntax: '{code}', icon: 'braces' },
  { id: 'link', labelKey: 'markup.link', syntax: '[text|url]', icon: 'link' }
]
