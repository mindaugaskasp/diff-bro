// Synthesized DragEvents: Chromium will not begin a native HTML5 drag from injected pointer input.
export function dragFirstRowToStart(): void {
  const row = document.querySelector('.snippets-section .row[draggable="true"]')
  if (!row) throw new Error('no draggable row')
  const transfer = new DataTransfer()
  row.dispatchEvent(new DragEvent('dragstart', { dataTransfer: transfer, bubbles: true }))
  const start = document.querySelector('.start-surface')
  if (!start) throw new Error('no start surface')
  start.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }))
  start.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true }))
}
