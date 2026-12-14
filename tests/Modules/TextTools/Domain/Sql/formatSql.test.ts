import { describe, expect, it } from 'vitest'
import { formatSql } from '../../../../../src/Modules/TextTools/Domain/Sql/formatSql'
import { SQL_SENTINEL } from '../../../../../src/Modules/TextTools/Domain/Sql/sqlSentinel'

describe('formatSql', () => {
  it('puts each clause on a line of its own, keeping literals as written', () => {
    expect(formatSql("select a from t where b = 'from x'")).toBe(
      "SELECT a\nFROM t\nWHERE b = 'from x'"
    )
  })

  it('keeps one blank line of a literal that spans lines, and no run of them', () => {
    expect(formatSql("select 'a\n\n\nb'")).toBe("SELECT 'a\n\nb'")
  })

  it('drops a placeholder that names no literal of the text', () => {
    expect(formatSql(`select ${SQL_SENTINEL}9${SQL_SENTINEL}`)).toBe('SELECT')
  })
})
