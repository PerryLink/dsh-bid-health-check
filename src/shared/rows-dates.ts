/**
 * Date checks: parse-ability, future bounds and data age.
 */

import { diffDays, parseWallClock } from './datetime.ts'
import { columnExists, locatorOf, optionalNumber, str, valueOf } from './rows-helpers.ts'
import type { CheckContext } from './rows-helpers.ts'

/**
 * The local calendar date of a captured check instant.
 *
 * checkedAt is an ISO instant (UTC); a register's "today" is the operator's
 * local calendar date. Slicing the UTC string turns 00:00-08:00 in UTC+8 into
 * yesterday, and would flag records dated today as future.
 * @param isoInstant - ISO-8601 timestamp, normally from checkedAt.
 * @returns local YYYY-MM-DD, falling back to the UTC prefix when unparseable.
 */
export function localDateOfInstant(isoInstant: string): string {
  const date = new Date(isoInstant)
  if (Number.isNaN(date.getTime())) return isoInstant.slice(0, 10)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function stampOf(wall: { date: string; time: string; hasTime: boolean }): string {
  return wall.hasTime ? `${wall.date} ${wall.time}` : wall.date
}

/** `date` — the field must parse, and may be bounded by another field or a literal. */
export function dateCheck(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  const notBeforeField = str(ctx.params, 'notBeforeField')
  const notAfterField = str(ctx.params, 'notAfterField')
  const notBefore = str(ctx.params, 'notBefore')
  const notAfter = str(ctx.params, 'notAfter')
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  const today = localDateOfInstant(ctx.options.checkedAt)
  for (const row of ctx.input.rows) {
    const raw = (valueOf(ctx.input, row, field) ?? '').trim()
    if (raw === '') continue
    const parsed = parseWallClock(raw)
    if (parsed === undefined) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」的值「${raw}」无法解析为日期`,
        `「${field}」应为 2026-03-15 或 2026-03-15 09:30 这样的可解析日期`,
        '核对日期写法；本条不会因为无法解析而跳过该行',
      )
      continue
    }
    const lowerRaw =
      notBeforeField !== '' ? (valueOf(ctx.input, row, notBeforeField) ?? '') : notBefore === 'today' ? today : notBefore
    const upperRaw =
      notAfterField !== '' ? (valueOf(ctx.input, row, notAfterField) ?? '') : notAfter === 'today' ? today : notAfter

    if (lowerRaw !== '') {
      const lower = parseWallClock(lowerRaw)
      if (lower === undefined) {
        ctx.add(
          locatorOf(row.row, field),
          `第 ${row.row} 行的下限日期「${lowerRaw}」无法解析，无法与「${field}」比较`,
          '用于比较的日期应可解析',
          '核对日期写法',
        )
      } else {
        const beforeLower =
          parsed.date < lower.date ||
          (parsed.date === lower.date && parsed.hasTime && lower.hasTime && parsed.minutes < lower.minutes)
        if (beforeLower) {
          ctx.add(
            locatorOf(row.row, field),
            `第 ${row.row} 行「${field}」为 ${stampOf(parsed)}，早于 ${notBeforeField !== '' ? `「${notBeforeField}」的 ` : ''}${stampOf(lower)}`,
            `「${field}」不应早于 ${stampOf(lower)}`,
            str(ctx.params, 'fix', '核对两个日期的填写；本条只比较先后'),
          )
        }
      }
    }
    if (upperRaw === '') continue
    const upper = parseWallClock(upperRaw)
    if (upper === undefined) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行的上限日期「${upperRaw}」无法解析，无法与「${field}」比较`,
        '用于比较的日期应可解析',
        '核对日期写法',
      )
      continue
    }
    const afterUpper =
      parsed.date > upper.date ||
      (parsed.date === upper.date && parsed.hasTime && upper.hasTime && parsed.minutes > upper.minutes)
    if (!afterUpper) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」为 ${stampOf(parsed)}，晚于 ${notAfterField !== '' ? `「${notAfterField}」的 ` : ''}${stampOf(upper)}`,
      `「${field}」不应晚于 ${stampOf(upper)}`,
      str(ctx.params, 'fix', '核对两个日期的填写；本条只比较先后'),
    )
  }
}

/** `noFutureDate` — a date must not be later than the check date. */
export function noFutureDate(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  const today = localDateOfInstant(ctx.options.checkedAt)
  for (const row of ctx.input.rows) {
    const raw = (valueOf(ctx.input, row, field) ?? '').trim()
    if (raw === '') continue
    const parsed = parseWallClock(raw)
    if (parsed === undefined) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」为「${raw}」，无法解析为日期`,
        `「${field}」应为 ${today} 之前的可解析日期`,
        '核对日期写法；本条识别 2026-03-15 与 2026-03-15 09:30 两种形式',
      )
      continue
    }
    if (parsed.date <= today) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」为 ${parsed.date}，晚于核对日 ${today}`,
      `「${field}」应不晚于核对日`,
      '核对日期是否填错；本条只核对先后，不判断数据是否可靠',
    )
  }
}

/** `dataAge` — a dated cell must be recent enough under a configured window. */
export function dataAge(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const maxDays = optionalNumber(ctx.params, 'maxDays')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  if (maxDays === undefined || maxDays <= 0) {
    ctx.skip(`规则库未配置 maxDays：「${field}」的数据新鲜度要求由本机构编辑口径规定，本引擎不硬编码`)
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  const today = localDateOfInstant(ctx.options.checkedAt)
  for (const row of ctx.input.rows) {
    const raw = (valueOf(ctx.input, row, field) ?? '').trim()
    if (raw === '') continue
    const parsed = parseWallClock(raw)
    if (parsed === undefined) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」为「${raw}」，无法解析为日期`,
        `「${field}」应为可解析日期，且距核对日不超过 ${maxDays} 天`,
        '核对日期写法',
      )
      continue
    }
    const age = diffDays(parsed.date, today)
    if (age <= maxDays) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」为 ${parsed.date}，距核对日 ${age} 天，超过配置的 ${maxDays} 天`,
      `「${field}」的数据不应早于核对日前 ${maxDays} 天`,
      str(ctx.params, 'fix', '更新数据或说明引用旧数据的原因；本条的天数来自本机构配置，不是标准数值'),
    )
  }
}
