/**
 * Parameter readers, cell lookup, check context and column probes.
 *
 * Every handler family reads its rule parameters and its cells through these
 * helpers, so the row-first-then-header rule and the absent-versus-blank
 * distinction are implemented exactly once.
 */

import type { Locator } from './report.ts'
import type { Row, TableInput, TableCheckOptions } from './rows-types.ts'

/** Read a string rule parameter. */
export function str(params: Record<string, unknown>, key: string, fallback = ''): string {
  const value = params[key]
  return typeof value === 'string' ? value : fallback
}

/**
 * Read a string-list rule parameter.
 *
 * A pack may name the key twice (`stringList(params, 'fields', 'fields')`) as a
 * readability habit; when the second name is the same as the first, or when it
 * resolves to nothing, an empty list is the honest fallback.
 */
export function stringList(params: Record<string, unknown>, key: string, fallback: string | readonly string[]): string[] {
  const value = params[key]
  if (Array.isArray(value)) {
    const out = value.filter((entry): entry is string => typeof entry === 'string')
    if (out.length > 0) return out
  }
  if (Array.isArray(fallback)) return [...fallback]
  // A bare string fallback means "same key again"; nothing else to look up.
  return []
}

/** Read a number from a cell, tolerating the shapes a spreadsheet export produces. */
export function numberOf(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined
  // Full-width digits are common in exported Chinese material.
  const normalised = raw
    .replace(/[\uff10-\uff19]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[,\s\u3000]/g, '')
  const match = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(normalised)
  if (match === null) return undefined
  let numeric = match[0]
  let rest = normalised.slice(match[0].length)
  // Chinese engineering exports write powers as 1.2×10-3 (or 1.2x10^-3).
  const power = /^[×xX*]10\^?([+-]?\d+)/.exec(rest)
  if (power !== null) {
    numeric = `${numeric}e${power[1] ?? ''}`
    rest = rest.slice(power[0].length)
  }
  // A trailing unit or percent sign is allowed, but extra digits are not:
  // "1200万元" / "50%" are numbers; "2026-03-15" / "见附件3" are not.
  if (/\d/.test(rest)) return undefined
  const value = Number(numeric)
  return Number.isFinite(value) ? value : undefined
}

/**
 * Read a field for a row, falling back to the material's header.
 *
 * A register often states a figure once for the whole set — an FOB value, a reference
 * document's revision, a contract total — rather than repeating it on every row.
 * Arithmetic that divides a row value by such a figure must find it, so every field
 * lookup goes through here.
 */
export function valueOf(input: TableInput, row: Row, field: string): string | undefined {
  const fromRow = row.fields[field]
  if (fromRow !== undefined && fromRow.trim() !== '') return fromRow
  const fromHeader = input.header[field]
  if (fromHeader !== undefined && fromHeader.trim() !== '') return fromHeader
  return undefined
}

/** True when the cell is present and not blank. */
export function filled(value: string | undefined): boolean {
  return value !== undefined && value.trim() !== ''
}

/**
 * True when the material gave this row the column at all, even with a blank cell.
 *
 * Presence checks need this distinction: "the column is not in this material" means the
 * check does not apply, while "the column is here and this cell is blank" is precisely
 * the finding to report. The reader marks a blank cell as an empty string, so the test is
 * whether the key exists — not whether `valueOf` returns text, which would fall through
 * to the header and report the wrong thing.
 */
export function provided(input: TableInput, row: Row, field: string): boolean {
  return row.fields[field] !== undefined || input.header[field] !== undefined
}

/** Read a numeric parameter without inventing a default. */
export function optionalNumber(params: Record<string, unknown>, key: string): number | undefined {
  const value = params[key]
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return value
}

/** A finding's location: a row when known, plus the field it concerns. */
export function locatorOf(row: number | undefined, field: string): Locator {
  const out: Locator = {}
  if (row !== undefined) out.row = row
  // `Locator` calls this `column`; writing `field` here meant the name was
  // silently dropped by `formatLocator` and never entered the issue id, so every
  // row-level finding rendered as a bare "第 N 行数据".
  if (field !== '') out.column = field
  return out
}

/** Everything a handler needs, plus the two ways it can report. */
export interface CheckContext {
  input: TableInput
  ruleId: string
  /** The flattened check parameters: rule params, then `check`, then call overrides. */
  params: Record<string, unknown>
  options: TableCheckOptions
  add: (locator: { row?: number; field?: string }, found: string, expected: string, fix?: string) => void
  skip: (reason: string) => void
}

/**
 * Whether the material carries the named column at all.
 *
 * Presence of the key, not presence of text: the reader marks a blank cell as an empty
 * string, so "the column is not in this material" (the check does not apply) and "the
 * column is here and its cells are blank" (exactly the finding to report) stay distinct.
 * Testing for text here would make an all-blank column look absent and let the check
 * pass silently — the one failure mode this engine family exists to prevent.
 */
export function columnExists(input: TableInput, field: string): boolean {
  if (input.header[field] !== undefined) return true
  return input.rows.some((row) => row.fields[field] !== undefined)
}

/** Whether any cell in the named column actually holds text. */
export function columnHasContent(input: TableInput, field: string): boolean {
  if (filled(input.header[field])) return true
  return input.rows.some((row) => filled(row.fields[field]))
}

/** The reason a column-level check did not apply, distinguishing absent from blank. */
export function columnAbsentReason(input: TableInput, field: string): string {
  if (!columnExists(input, field)) return `材料没有「${field}」列，本条不适用`
  return `材料有「${field}」列但该列全为空（核对日 ${input.target === '' ? '未知' : '已提供'}）`
}
