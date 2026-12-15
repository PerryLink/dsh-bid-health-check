/**
 * Value and cross-row checks: numeric cells, uniqueness, ordering, sums and
 * group counts.
 */

import { columnExists, locatorOf, numberOf, optionalNumber, str, valueOf } from './rows-helpers.ts'
import type { CheckContext } from './rows-helpers.ts'
import type { Row } from './rows-types.ts'

/** `number` — the cell must parse as a number, optionally positive or bounded. */
export function numberCheck(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  const min = optionalNumber(ctx.params, 'min')
  const max = optionalNumber(ctx.params, 'max')
  const positive = ctx.params.positive === true
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const row of ctx.input.rows) {
    const raw = (valueOf(ctx.input, row, field) ?? '').trim()
    if (raw === '') continue
    const value = numberOf(raw)
    if (value === undefined) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」的值「${raw}」无法解析为数字`,
        `「${field}」应填写数字`,
        str(ctx.params, 'fix', '核对填写形式；本条只核对可解析性，不判断数值是否合理'),
      )
      continue
    }
    if (positive && value <= 0) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」为 ${value}，不是正数`,
        `「${field}」应为大于零的数值`,
        str(ctx.params, 'fix', '核对取值；本条只核对是否为正数'),
      )
      continue
    }
    if (min !== undefined && value < min) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」为 ${value}，小于配置下限 ${min}`,
        `「${field}」应不小于 ${min}`,
        str(ctx.params, 'fix', '核对取值；本条的上下限来自本机构配置'),
      )
      continue
    }
    if (max === undefined || value <= max) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」为 ${value}，大于配置上限 ${max}`,
      `「${field}」应不大于 ${max}`,
      str(ctx.params, 'fix', '核对取值；本条的上下限来自本机构配置'),
    )
  }
}

/** `unique` — no two rows may share the same value, ignoring whitespace. */
export function uniqueCheck(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const secondaryField = str(ctx.params, 'secondaryField')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  const seen = new Map<string, { row: Row; value: string; secondary: string }>()
  let considered = 0
  for (const row of ctx.input.rows) {
    const value = (valueOf(ctx.input, row, field) ?? '').replace(/[\s\u3000]/g, '')
    if (value === '') continue
    const secondary =
      secondaryField === '' ? '' : (valueOf(ctx.input, row, secondaryField) ?? '').replace(/[\s\u3000]/g, '')
    considered += 1
    const key = secondaryField === '' ? value : `${value}\u0000${secondary}`
    const first = seen.get(key)
    if (first === undefined) {
      seen.set(key, { row, value, secondary })
      continue
    }
    const scope = secondaryField === '' ? `「${field}」` : `「${field}」+「${secondaryField}」`
    ctx.add(
      locatorOf(row.row, field),
      secondaryField === ''
        ? `第 ${row.row} 行「${field}」的值「${valueOf(ctx.input, row, field)}」与第 ${first.row.row} 行重复`
        : `第 ${row.row} 行「${field}」为「${valueOf(ctx.input, row, field)}」、「${secondaryField}」为「${valueOf(ctx.input, row, secondaryField)}」，与第 ${first.row.row} 行重复`,
      `${scope}在材料内应唯一`,
      str(ctx.params, 'fix', '核对是否重复登记或抄错；本条只核对唯一性'),
    )
  }
  if (considered === 0) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
  }
}

/** `sequence` — numbers in the field should be continuous over their own range. */
export function sequenceCheck(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  const numbers = ctx.input.rows
    .map((row) => ({ row, value: numberOf(valueOf(ctx.input, row, field)) }))
    .filter((entry): entry is { row: Row; value: number } => entry.value !== undefined)
  if (numbers.length < 2) {
    ctx.skip(`材料中「${field}」可解析为数字的行不足两行，无法核对连续性`)
    return
  }
  const values = numbers.map((entry) => Math.round(entry.value))
  const min = Math.min(...values)
  const max = Math.max(...values)
  if (max - min + 1 > 5000) {
    ctx.skip(`「${field}」的取值跨度过大（${min}~${max}），本条不执行`)
    return
  }
  const present = new Set(values)
  const missing: number[] = []
  for (let value = min; value <= max; value += 1) {
    if (!present.has(value)) missing.push(value)
  }
  if (missing.length === 0) return
  ctx.add(
    locatorOf(numbers[0]?.row.row, field),
    `${field} 范围 ${min}~${max} 中缺 ${missing.length} 个号：${missing.slice(0, 20).join('、')}${missing.length > 20 ? ' 等' : ''}`,
    `「${field}」应在同一范围内连续`,
    '核对是否漏登记；缺号本身不构成问题，需人工确认',
  )
}

/** `sum` — a column of numbers must total a header field. */
export function sumCheck(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const headerField = str(ctx.params, 'headerField')
  if (field === '' || headerField === '') {
    ctx.skip('规则库未配置 field 或 headerField，本条不执行')
    return
  }
  const parsed = ctx.input.rows
    .map((row) => numberOf(valueOf(ctx.input, row, field)))
    .filter((value): value is number => value !== undefined)
  if (parsed.length === 0) {
    ctx.skip(`材料没有可解析为数字的「${field}」值，无法核对合计`)
    return
  }
  const declared = numberOf(ctx.input.header[headerField])
  if (declared === undefined) {
    ctx.skip(`材料未提供可解析的「${headerField}」，无法与「${field}」的合计核对`)
    return
  }
  const total = parsed.reduce((sum, value) => sum + value, 0)
  const tolerance = optionalNumber(ctx.params, 'tolerance') ?? 0
  const gap = Math.abs(total - declared)
  if (gap <= tolerance) return
  ctx.add(
    locatorOf(undefined, field),
    `${parsed.length} 行的「${field}」合计 ${Number(total.toFixed(4))}，与「${headerField}」${declared} 相差 ${Number(gap.toFixed(4))}`,
    `「${field}」的合计应与「${headerField}」一致，允许偏差 ${tolerance}`,
    '核对是否有行遗漏、重复计入或口径不一致；本条只做加法核对',
  )
}

/** `sumToConstant` — a column of numbers must total a configured constant. */
export function sumToConstant(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const target = optionalNumber(ctx.params, 'target')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  if (target === undefined || target <= 0) {
    ctx.skip(`规则库未配置 target：「${field}」的合计目标由招标文件或本机构口径规定，本引擎不硬编码`)
    return
  }
  const parsed = ctx.input.rows
    .map((row) => numberOf(valueOf(ctx.input, row, field)))
    .filter((value): value is number => value !== undefined)
  if (parsed.length === 0) {
    ctx.skip(`材料没有可解析为数字的「${field}」值，无法核对合计`)
    return
  }
  const tolerance = optionalNumber(ctx.params, 'tolerance') ?? 0
  const total = parsed.reduce((sum, value) => sum + value, 0)
  const gap = Math.abs(total - target)
  if (gap <= tolerance) return
  ctx.add(
    locatorOf(undefined, field),
    `${parsed.length} 行的「${field}」合计 ${Number(total.toFixed(4))}，与配置的目标值 ${target} 相差 ${Number(gap.toFixed(4))}`,
    `「${field}」的合计应为 ${target}，允许偏差 ${tolerance}`,
    // The default fix text must survive wording.ts's guard, which scans the
    // RENDERED report for adjudicating phrases and throws. An earlier version
    // ended "…不判断设置是否合规", which reads as a disclaimer but is a bare
    // substring hit, so every rule that fell through to this default crashed the
    // renderer the first time it fired. Disclaimers have to be phrased without
    // the forbidden words, not around them.
    str(ctx.params, 'fix', '核对是否有行遗漏或数值抄错；本条只做加法核对，不评价分值设置本身'),
  )
}

/** `countPerGroup` — each group value must appear at least N times. */
export function countPerGroup(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const minRows = optionalNumber(ctx.params, 'minRows') ?? 1
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  const groups = new Map<string, Row[]>()
  for (const row of ctx.input.rows) {
    const value = (valueOf(ctx.input, row, field) ?? '').trim()
    if (value === '') continue
    const bucket = groups.get(value)
    if (bucket === undefined) groups.set(value, [row])
    else bucket.push(row)
  }
  if (groups.size === 0) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const [value, rows] of groups) {
    if (rows.length >= minRows) continue
    ctx.add(
      locatorOf(rows[0]?.row, field),
      `「${field}」为「${value}」的只有 ${rows.length} 行，少于配置的 ${minRows} 行`,
      `每个「${field}」应至少出现 ${minRows} 行`,
      str(ctx.params, 'fix', '核对是否漏登记；本条只核对行数，不判断内容是否完整'),
    )
  }
}
