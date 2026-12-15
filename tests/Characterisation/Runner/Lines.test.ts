import { describe, expect, it } from 'vitest'
import { codeForLine, lineRangeFor, runnableLines } from './rendererSubject'

const lines = (...text: string[]): string => text.join('\n')

const ORDERS = lines(
  '#!/usr/bin/env python3',
  "# Orders from today's export",
  'orders = [("A-104", 3, 12.50), ("B-221", 1, 89.00)]',
  'total = sum(qty * price for _, qty, price in orders)',
  'print(f"Total: {total:.2f}")',
  'for oid, qty, price in orders:',
  '    print(f"{oid}: {qty}")',
  '',
  'print("Sent")'
)

const PHP = lines(
  '<?php',
  '// Orders',
  '$orders = [3, 1, 2];',
  'foreach ($orders as $o) {',
  '    echo $o, "\\n";',
  '}',
  '/* a note',
  '   over two lines */',
  'echo "done {braces}\\n";'
)

const CURLS = lines(
  '# health checks',
  'curl -fsS https://example.com/health',
  '',
  'curl -X POST https://example.com/api \\',
  "  -H 'Content-Type: application/json' \\",
  '  -d \'{"a": 1}\'',
  "curl -d 'two",
  "lines' https://example.com",
  '-H oops'
)

describe('the lines that get a play button', () => {
  it('are none for a language that cannot run, whatever it is called', () => {
    for (const language of ['javascript', '', 'constructor', 'toString', '__proto__']) {
      expect(runnableLines(language, 'print(1)')).toEqual([])
      expect(lineRangeFor(language, 'print(1)', 1)).toBeNull()
      expect(codeForLine(language, 'print(1)', 1)).toBeNull()
    }
  })

  it('are the python lines with code: not a comment, a blank, or the inside of a string', () => {
    expect(runnableLines('python', ORDERS)).toEqual([3, 4, 5, 6, 7, 9])
    expect(runnableLines('python', 'print("#1")')).toEqual([1])
    expect(runnableLines('python', lines('note = """', 'not code', '"""', 'print(note)'))).toEqual([
      1, 4
    ])
    expect(runnableLines('python', lines("s = 'it\\'s # not a comment'", '   ', '# c'))).toEqual([
      1
    ])
  })

  it('are the php lines with code: not the open tag, a comment of either kind, or a block comment', () => {
    expect(runnableLines('php', PHP)).toEqual([3, 4, 5, 6, 9])
    expect(runnableLines('php', lines('<?php', '# note', 'echo 1;'))).toEqual([3])
    expect(runnableLines('php', lines('  <?php echo 1;', '<?phpx'))).toEqual([2])
  })

  it('are the lines that start a curl command, never a continuation of one', () => {
    expect(runnableLines('curl', CURLS)).toEqual([2, 4, 7])
    expect(runnableLines('curl', lines('curl.exe https://x', 'curly', '  curl'))).toEqual([1, 3])
  })
})

describe('what a press on a python line runs', () => {
  it('is nothing for a line with no button', () => {
    for (const line of [2, 8, 0, 99]) expect(codeForLine('python', ORDERS, line)).toBeNull()
  })

  it('is everything from line one to that line', () => {
    expect(codeForLine('python', ORDERS, 5)).toEqual({
      code: ORDERS.split('\n').slice(0, 5).join('\n'),
      firstLine: 1,
      lastLine: 5
    })
  })

  it('reaches the end of the block the line opens, and of what sits deeper under it', () => {
    expect(lineRangeFor('python', ORDERS, 6)).toEqual({ firstLine: 1, lastLine: 7 })
    const nested = lines(
      'for x in xs:',
      '    if x:',
      '        print(x)',
      '    print("-")',
      'print("end")'
    )
    expect(lineRangeFor('python', nested, 2)?.lastLine).toBe(3)
    expect(lineRangeFor('python', nested, 4)?.lastLine).toBe(4)
    expect(lineRangeFor('python', nested, 1)?.lastLine).toBe(4)
  })

  it('crosses blank lines inside a block and stops before trailing ones', () => {
    const text = lines('for x in xs:', '    a = x', '', '    print(a)', '', 'print("end")')
    expect(lineRangeFor('python', text, 1)?.lastLine).toBe(4)
  })

  it('carries an open bracket, a backslash, and a triple-quoted string through', () => {
    const bracket = lines('total = sum(', '    x for x in nums', ')', 'print(total)')
    expect(lineRangeFor('python', bracket, 1)?.lastLine).toBe(3)
    expect(lineRangeFor('python', bracket, 2)?.lastLine).toBe(3)
    expect(lineRangeFor('python', lines('x = 1 + \\', '    2', 'print(x)'), 1)?.lastLine).toBe(2)
    expect(
      lineRangeFor('python', lines('note = """', 'not code', '"""', 'print(note)'), 1)?.lastLine
    ).toBe(3)
  })

  it('carries a decorator through the definition under it', () => {
    const decorated = lines('@dataclass', 'class Order:', '    id: str', 'print(Order)')
    expect(lineRangeFor('python', decorated, 1)?.lastLine).toBe(3)
    expect(lineRangeFor('python', '@lonely', 1)?.lastLine).toBe(1)
  })
})

describe('what a press on a php line runs', () => {
  it('reaches the close of a braced block, from inside it too, and ignores braces in a string', () => {
    expect(lineRangeFor('php', PHP, 4)).toEqual({ firstLine: 1, lastLine: 6 })
    expect(lineRangeFor('php', PHP, 5)?.lastLine).toBe(6)
    expect(lineRangeFor('php', PHP, 9)?.lastLine).toBe(9)
  })

  it('carries a statement to its semicolon, and stops at the last line when a block never closes', () => {
    expect(
      lineRangeFor('php', lines('<?php', 'if ($x)', '    echo 1;', 'echo 2;'), 2)?.lastLine
    ).toBe(3)
    expect(
      lineRangeFor('php', lines('<?php', 'foreach ($a as $b) {', '    echo $b;'), 2)?.lastLine
    ).toBe(3)
  })
})

describe('what a press on a curl line runs', () => {
  // Each command stands alone, so a press runs only its own.
  it('is that one command, with its continuations and any quote left open across lines', () => {
    expect(codeForLine('curl', CURLS, 2)).toEqual({
      code: 'curl -fsS https://example.com/health',
      firstLine: 2,
      lastLine: 2
    })
    expect(codeForLine('curl', CURLS, 4)).toEqual({
      code: CURLS.split('\n').slice(3, 6).join('\n'),
      firstLine: 4,
      lastLine: 6
    })
    expect(lineRangeFor('curl', CURLS, 7)).toEqual({ firstLine: 7, lastLine: 8 })
  })

  // An unquoted URL glob is no reason to read on.
  it('does not read on for an open bracket', () => {
    expect(lineRangeFor('curl', lines('curl https://x/[1-3', 'curl https://y'), 1)?.lastLine).toBe(
      1
    )
  })

  it('is nothing for a continuation, a comment or a line that is not curl', () => {
    for (const line of [1, 3, 5, 6, 8, 9]) expect(codeForLine('curl', CURLS, line)).toBeNull()
  })
})
