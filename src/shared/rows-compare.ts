/**
 * Cross-field comparison checks: a verdict that must agree with its limit, and
 * the gap between two dates.
 */

import { diffMinutes, parseWallClock } from './datetime.ts'
import { filled, locatorOf, numberOf, optionalNumber, str, stringList, valueOf } from './rows-helpers.ts'
import type { CheckContext } from './rows-helpers.ts'

/**
 * `thresholdCompare` — a verdict must agree with how the value compares to its limit.
 *
 * Definitional: if a measured result exceeds the limit the register itself records, the
 * register's own verdict must say so. It never supplies a limit — the limit comes from the
 * material — so it cannot find a limit taken from the wrong standard, which is a substantive
 * question the plugin leaves to the reader.
 */
export function thresholdCompare(ctx: CheckContext): void {
  const valueField = str(ctx.params, 'valueField')
  const limitField = str(ctx.params, 'limitField')
  const verdictField = str(ctx.params, 'verdictField')
  const overValues = stringList(ctx.params, 'overValues', 'overValues')
  const atMostValues = stringList(ctx.params, 'atMostValues', 'atMostValues')
  if (valueField === '' || limitField === '' || verdictField === '') {
    ctx.skip('规则库未配置 valueField、limitField 或 verdictField，本条不执行')
    return
  }
  if (overValues.length === 0 || atMostValues.length === 0) {
    ctx.skip('规则库未配置 overValues 或 atMostValues：判定取值由本机构口径决定，本引擎不硬编码')
    return
  }
  const tolerance = optionalNumber(ctx.params, 'tolerance') ?? 0
  const usable = ctx.input.rows.filter(
    (row) =>
      filled(valueOf(ctx.input, row, valueField)) &&
      filled(valueOf(ctx.input, row, limitField)) &&
      filled(valueOf(ctx.input, row, verdictField)),
  )
  if (usable.length === 0) {
    ctx.skip(`材料没有同时填写「${valueField}」「${limitField}」与「${verdictField}」的行，本条不适用`)
    return
  }
  for (const row of usable) {
    const value = numberOf(valueOf(ctx.input, row, valueField))
    const limit = numberOf(valueOf(ctx.input, row, limitField))
    const verdict = (valueOf(ctx.input, row, verdictField) ?? '').trim()
    if (value === undefined || limit === undefined) {
      ctx.add(
        locatorOf(row.row, valueField),
        `第 ${row.row} 行的「${valueField}」或「${limitField}」无法解析为数值，无法与判定比对`,
        '两个数应可解析，判定应与它们的大小关系相符',
        '核对填写形式；本条只比对台账自己写的限值',
      )
      continue
    }
    const isOver = overValues.includes(verdict)
    const isAtMost = atMostValues.includes(verdict)
    if (!isOver && !isAtMost) {
      ctx.add(
        locatorOf(row.row, verdictField),
        `第 ${row.row} 行「${verdictField}」的值为「${verdict}」，不在配置的判定取值内`,
        `「${verdictField}」应为 ${overValues.join(' / ')}（超标）或 ${atMostValues.join(' / ')}（未超标）之一`,
        '补齐 overValues 或 atMostValues，或修正该栏；本条只核对取值是否在册',
      )
      continue
    }
    const actuallyOver = value > limit + tolerance
    if (actuallyOver === isOver) continue
    ctx.add(
      locatorOf(row.row, verdictField),
      `第 ${row.row} 行「${valueField}」为 ${value}、「${limitField}」为 ${limit}，而判定为「${verdict}」`,
      actuallyOver
        ? `${value} 超过限值 ${limit}，判定应表示超标`
        : `${value} 未超过限值 ${limit}，判定应表示未超标`,
      '核对三个数值与判定；本条只按台账自己写的限值比较，不判断该限值是否取对了标准',
    )
  }
}

/**
 * `dateGap` — a later date must be at least N days after an earlier one.
 *
 * Built for a waiting period between two events the register already records: an
 * application date and a harvest date with a withdrawal period between them. The N comes
 * from the material, so the check makes no claim about what the period *should* be.
 */
export function dateGap(ctx: CheckContext): void {
  const earlierField = str(ctx.params, 'earlierField')
  const laterField = str(ctx.params, 'laterField')
  const minDaysField = str(ctx.params, 'minDaysField')
  const minDaysLiteral = optionalNumber(ctx.params, 'minDays')
  if (earlierField === '' || laterField === '' || (minDaysField === '' && minDaysLiteral === undefined)) {
    ctx.skip('规则库未配置 earlierField、laterField 与 minDays/minDaysField，本条不执行')
    return
  }
  const usable = ctx.input.rows.filter(
    (row) =>
      filled(valueOf(ctx.input, row, earlierField)) &&
      filled(valueOf(ctx.input, row, laterField)) &&
      (minDaysField === '' || filled(valueOf(ctx.input, row, minDaysField))),
  )
  if (usable.length === 0) {
    ctx.skip(
      `材料没有同时填写「${earlierField}」「${laterField}」${minDaysField === '' ? '' : `「${minDaysField}」`} 的行，本条不适用`,
    )
    return
  }
  let checked = 0
  for (const row of usable) {
    const earlier = parseWallClock(valueOf(ctx.input, row, earlierField) ?? '')
    const later = parseWallClock(valueOf(ctx.input, row, laterField) ?? '')
    const required = minDaysField === '' ? minDaysLiteral : numberOf(valueOf(ctx.input, row, minDaysField))
    if (earlier === undefined || later === undefined || required === undefined) {
      ctx.add(
        locatorOf(row.row, laterField),
        `第 ${row.row} 行的「${earlierField}」「${laterField}」或「${minDaysField}」中有无法解析的值`,
        '两个日期应可解析，间隔天数应为数值',
        '核对填写形式；本条只做日期间隔核对',
      )
      continue
    }
    checked += 1
    const gap = diffMinutes(earlier, later) / 1440
    if (gap + 1e-9 >= required) continue
    ctx.add(
      locatorOf(row.row, laterField),
      `第 ${row.row} 行「${laterField}」为 ${later.date}，距「${earlierField}」${earlier.date} 只有 ${Number(gap.toFixed(4))} 天，少于${minDaysField === '' ? '配置的' : `「${minDaysField}」的`} ${required} 天`,
      `「${laterField}」应不早于「${earlierField}」之后 ${required} 天`,
      str(ctx.params, 'fix', '核对三个字段的填写；本条只按台账自己写的间隔天数核对，不判断该天数是否恰当'),
    )
  }
  if (checked === 0) {
    ctx.skip(
      `材料中的「${earlierField}」「${laterField}」${minDaysField === '' ? '' : `「${minDaysField}」`} 没有可解析的组合，无法核对间隔`,
    )
  }
}
