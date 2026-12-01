/**
 * Presence, enumeration and pattern checks.
 *
 * Answers whether a column is here, whether it is filled where it must be,
 * and whether each cell holds one of the allowed shapes; it does not judge a
 * value beyond the shape the rule pack declares.
 */

import { columnExists, filled, locatorOf, provided, str, stringList, valueOf } from './rows-helpers.ts'
import type { CheckContext } from './rows-helpers.ts'

/** `presence` — the named field must be filled on every row. */
export function presence(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  // Only rows the material actually gave this column are held to it.
  const covered = ctx.input.rows.filter((row) => provided(ctx.input, row, field))
  if (covered.length === 0) {
    ctx.skip(`材料没有携带「${field}」列的行，本条不适用`)
    return
  }
  for (const row of covered) {
    if (filled(valueOf(ctx.input, row, field))) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」为空`,
      `「${field}」应填写`,
      str(ctx.params, 'fix', '补填该栏；本条只核对是否填写，不判断内容是否恰当'),
    )
  }
}

/** `presenceAny` — at least one of the named fields must be filled on every row. */
export function presenceAny(ctx: CheckContext): void {
  const fields = stringList(ctx.params, 'fields', 'fields')
  if (fields.length === 0) {
    ctx.skip('规则库未配置 fields，本条不执行')
    return
  }
  if (!fields.some((field) => columnExists(ctx.input, field))) {
    ctx.skip(`材料没有 ${fields.join('、')} 中的任何一列，本条不适用`)
    return
  }
  // Which rows the requirement covers: a row counts only when the material gave it
  // at least one of the columns being checked. This keeps a summary or spacer row
  // that carries none of them from being reported as a blank.
  const covered = ctx.input.rows.filter((row) => fields.some((field) => provided(ctx.input, row, field)))
  if (covered.length === 0) {
    ctx.skip(`材料没有携带 ${fields.join('、')} 任一列的行，本条不适用`)
    return
  }
  for (const row of covered) {
    if (fields.some((field) => filled(valueOf(ctx.input, row, field)))) continue
    ctx.add(
      locatorOf(row.row, fields[0] as string),
      `第 ${row.row} 行 ${fields.join('、')} 都为空`,
      `${fields.join('、')} 至少应填写一项`,
      str(ctx.params, 'fix', '至少补填一项；本条只核对是否填写，不判断内容是否恰当'),
    )
  }
}

/** `enum` — the cell must hold one of the configured values. */
export function enumCheck(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const allowed = stringList(ctx.params, 'values', 'values')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  if (allowed.length === 0) {
    ctx.skip(`规则库未配置 values：「${field}」的取值口径由本机构规定，本引擎不硬编码`)
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const row of ctx.input.rows) {
    const value = (valueOf(ctx.input, row, field) ?? '').trim()
    if (value === '') continue
    if (allowed.includes(value)) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」的值为「${value}」`,
      `「${field}」应为 ${allowed.join(' / ')} 之一`,
      str(ctx.params, 'fix', '核对取值来源；本条只核对是否在册，不判断取值本身是否恰当'),
    )
  }
}

/** `pattern` — the cell must match the configured regular expression. */
export function patternCheck(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const pattern = str(ctx.params, 'pattern')
  if (field === '' || pattern === '') {
    ctx.skip('规则库未配置 field 或 pattern，本条不执行')
    return
  }
  let matcher: RegExp
  try {
    matcher = new RegExp(pattern)
  } catch (error) {
    ctx.skip(`规则库配置的 pattern 不是合法正则：${error instanceof Error ? error.message : String(error)}`)
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const row of ctx.input.rows) {
    const value = (valueOf(ctx.input, row, field) ?? '').trim()
    if (value === '') continue
    if (matcher.test(value)) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」的值「${value}」不符合配置的形式`,
      `「${field}」应匹配 ${pattern}`,
      str(ctx.params, 'fix', '核对填写形式；本条只核对形式，不判断内容是否正确'),
    )
  }
}
