/**
 * Arithmetic checks that relate several numeric columns, or compare a row
 * number with a configured threshold. Every limit comes from the rule pack or
 * the material; the engine never supplies one of its own.
 */

import { parseWallClock } from './datetime.ts'
import { columnExists, filled, locatorOf, numberOf, optionalNumber, str, stringList, valueOf } from './rows-helpers.ts'
import type { CheckContext } from './rows-helpers.ts'
import type { Row } from './rows-types.ts'

/** `thresholdPresence` — a row crossing the threshold must carry the named field. */
export function thresholdPresence(ctx: CheckContext): void {
  const triggerField = str(ctx.params, 'triggerField')
  const requiredField = str(ctx.params, 'requiredField')
  const threshold = optionalNumber(ctx.params, 'threshold')
  if (triggerField === '' || requiredField === '') {
    ctx.skip('规则库未配置 triggerField 或 requiredField，本条不执行')
    return
  }
  if (threshold === undefined || threshold <= 0) {
    ctx.skip('规则库未配置 threshold：「多高算高风险、多高必须提措施」取决于本机构风险准则，本引擎不硬编码')
    return
  }
  const triggered = ctx.input.rows.filter((row) => {
    const value = numberOf(valueOf(ctx.input, row, triggerField))
    return value !== undefined && value >= threshold
  })
  if (triggered.length === 0) {
    ctx.skip(`材料中没有「${triggerField}」达到 ${threshold} 的行，本条不适用`)
    return
  }
  for (const row of triggered) {
    if (filled(valueOf(ctx.input, row, requiredField))) continue
    ctx.add(
      locatorOf(row.row, requiredField),
      `第 ${row.row} 行「${triggerField}」为 ${valueOf(ctx.input, row, triggerField)}，达到配置阈值 ${threshold}，但未填写「${requiredField}」`,
      `「${triggerField}」达到 ${threshold} 的行应填写「${requiredField}」`,
      '补填；本条的阈值来自本机构配置，不是标准数值',
    )
  }
}

/** `thresholdBelow` — a value must not fall below the configured criterion. */
export function thresholdBelow(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const threshold = optionalNumber(ctx.params, 'threshold')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  if (threshold === undefined || threshold <= 0) {
    ctx.skip('规则库未配置 threshold：接收准则因行业、顾客与特性重要度而异，本引擎不硬编码任何准则')
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const row of ctx.input.rows) {
    const value = numberOf(valueOf(ctx.input, row, field))
    if (value === undefined) continue
    if (value >= threshold) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」为 ${value}，低于本机构配置的准则 ${threshold}`,
      `「${field}」应不低于 ${threshold}`,
      str(ctx.params, 'fix', '核对取值；本条的准则来自本机构或顾客配置，不是标准数值'),
    )
  }
}

/** `fieldComparison` — two fields must satisfy a stated relation. */
export function fieldComparison(ctx: CheckContext): void {
  const leftField = str(ctx.params, 'leftField')
  const rightField = str(ctx.params, 'rightField')
  const relation = str(ctx.params, 'relation', 'gte')
  if (leftField === '' || rightField === '') {
    ctx.skip('规则库未配置 leftField 或 rightField，本条不执行')
    return
  }
  const label: Record<string, string> = {
    gte: '不小于',
    gt: '大于',
    lte: '不大于',
    lt: '小于',
    eq: '等于',
  }
  const comparable = ctx.input.rows.filter(
    (row) => filled(valueOf(ctx.input, row, leftField)) && filled(valueOf(ctx.input, row, rightField)),
  )
  if (comparable.length === 0) {
    ctx.skip(`材料没有同时填写「${leftField}」与「${rightField}」的行，本条不适用`)
    return
  }
  for (const row of comparable) {
    const leftRaw = valueOf(ctx.input, row, leftField) ?? ''
    const rightRaw = valueOf(ctx.input, row, rightField) ?? ''
    const left = numberOf(leftRaw)
    const right = numberOf(rightRaw)
    const leftDate = left === undefined ? parseWallClock(leftRaw) : undefined
    const rightDate = right === undefined ? parseWallClock(rightRaw) : undefined
    let ok: boolean | undefined
    if (left !== undefined && right !== undefined) {
      ok =
        relation === 'gte'
          ? left >= right
          : relation === 'gt'
            ? left > right
            : relation === 'lte'
              ? left <= right
              : relation === 'lt'
                ? left < right
                : relation === 'eq'
                  ? left === right
                  : undefined
    } else if (leftDate !== undefined && rightDate !== undefined) {
      ok =
        relation === 'gte'
          ? leftDate.date >= rightDate.date
          : relation === 'gt'
            ? leftDate.date > rightDate.date
            : relation === 'lte'
              ? leftDate.date <= rightDate.date
              : relation === 'lt'
                ? leftDate.date < rightDate.date
                : relation === 'eq'
                  ? leftDate.date === rightDate.date
                  : undefined
    }
    if (ok === undefined) {
      ctx.add(
        locatorOf(row.row, leftField),
        `第 ${row.row} 行「${leftField}」${leftRaw} 与「${rightField}」${rightRaw} 无法作为可比数值或日期比较`,
        `「${leftField}」应${label[relation] ?? relation}「${rightField}」`,
        '核对两栏的填写形式；本条只做比较，不判断数值是否真实',
      )
      continue
    }
    if (ok) continue
    ctx.add(
      locatorOf(row.row, leftField),
      `第 ${row.row} 行「${leftField}」为 ${leftRaw}，「${rightField}」为 ${rightRaw}，不满足${label[relation] ?? relation}关系`,
      `「${leftField}」应${label[relation] ?? relation}「${rightField}」`,
      str(ctx.params, 'fix', '核对两栏是否填反或抄错；本条只做比较，不判断数值是否真实'),
    )
  }
}

/** `intervalOrder` — three values must be ordered low ≤ middle ≤ high. */
export function intervalOrder(ctx: CheckContext): void {
  const lowerField = str(ctx.params, 'lowerField')
  const middleField = str(ctx.params, 'middleField')
  const upperField = str(ctx.params, 'upperField')
  if (lowerField === '' || middleField === '' || upperField === '') {
    ctx.skip('规则库未配置 lowerField、middleField 或 upperField，本条不执行')
    return
  }
  const usable = ctx.input.rows.filter(
    (row) =>
      filled(valueOf(ctx.input, row, lowerField)) &&
      filled(valueOf(ctx.input, row, middleField)) &&
      filled(valueOf(ctx.input, row, upperField)),
  )
  if (usable.length === 0) {
    ctx.skip(`材料没有同时填写「${lowerField}」「${middleField}」「${upperField}」的行，本条不适用`)
    return
  }
  for (const row of usable) {
    const lower = numberOf(valueOf(ctx.input, row, lowerField))
    const middle = numberOf(valueOf(ctx.input, row, middleField))
    const upper = numberOf(valueOf(ctx.input, row, upperField))
    if (lower === undefined || middle === undefined || upper === undefined) {
      ctx.add(
        locatorOf(row.row, middleField),
        `第 ${row.row} 行的「${lowerField}」「${middleField}」「${upperField}」中有无法解析为数值的值`,
        `三个值应可比较，且满足 ${lowerField} ≤ ${middleField} ≤ ${upperField}`,
        '核对填写形式',
      )
      continue
    }
    if (lower <= middle && middle <= upper) continue
    ctx.add(
      locatorOf(row.row, middleField),
      `第 ${row.row} 行「${middleField}」为 ${middle}，而「${lowerField}」为 ${lower}、「${upperField}」为 ${upper}`,
      `应满足 ${lowerField} ≤ ${middleField} ≤ ${upperField}`,
      '核对三个数值的填写；本条只核对次序，不判断数值是否正确',
    )
  }
}

/** `productOf` — the result must equal the product of the named factors. */
export function productOf(ctx: CheckContext): void {
  const resultField = str(ctx.params, 'resultField')
  const factors = stringList(ctx.params, 'factorFields', 'factorFields')
  if (resultField === '' || factors.length === 0) {
    ctx.skip('规则库未配置 resultField 或 factorFields，本条不执行')
    return
  }
  const tolerance = optionalNumber(ctx.params, 'tolerance') ?? 0
  const usable = ctx.input.rows.filter(
    (row) =>
      filled(valueOf(ctx.input, row, resultField)) &&
      factors.every((factor) => filled(valueOf(ctx.input, row, factor))),
  )
  if (usable.length === 0) {
    ctx.skip(`材料没有同时填写「${resultField}」与 ${factors.join('、')} 的行，无法核对乘积`)
    return
  }
  const round = (value: number): number => Number(value.toFixed(6))
  for (const row of usable) {
    const declared = numberOf(valueOf(ctx.input, row, resultField))
    const values = factors.map((factor) => numberOf(valueOf(ctx.input, row, factor)))
    if (declared === undefined || values.some((value) => value === undefined)) {
      ctx.add(
        locatorOf(row.row, resultField),
        `第 ${row.row} 行的「${resultField}」或 ${factors.join('、')} 中有无法解析为数值的值`,
        `「${resultField}」应等于 ${factors.join(' × ')}`,
        '核对填写形式；本条只做算术核对，不判断各因子是否正确',
      )
      continue
    }
    const numbers = values as number[]
    const product = numbers.reduce((total, value) => total * value, 1)
    if (Math.abs(product - declared) <= tolerance) continue
    ctx.add(
      locatorOf(row.row, resultField),
      `第 ${row.row} 行「${resultField}」填报 ${declared}，而 ${numbers.join(' × ')} = ${round(product)}`,
      `「${resultField}」应等于 ${factors.join(' × ')}`,
      '核对是否抄错或漏改；本条只做算术核对，不判断各因子是否正确',
    )
  }
}

/** `formula` — the result must equal an arithmetic expression over other fields. */
export function formula(ctx: CheckContext): void {
  const resultField = str(ctx.params, 'resultField')
  const expression = ctx.params.expression
  if (resultField === '' || typeof expression !== 'object' || expression === null || Array.isArray(expression)) {
    ctx.skip('规则库未配置 resultField 或 expression，本条不执行')
    return
  }
  const spec = expression as { op?: unknown; fields?: unknown; scale?: unknown; signs?: unknown }
  const op = typeof spec.op === 'string' ? spec.op : ''
  const fields = Array.isArray(spec.fields)
    ? spec.fields.filter((entry): entry is string => typeof entry === 'string')
    : []
  const scale = typeof spec.scale === 'number' && Number.isFinite(spec.scale) ? spec.scale : 1
  /**
   * Per-term signs for `sum`.
   *
   * A composed total is naturally written as some terms added and others subtracted —
   * `配件费 + 工时费 − 折扣`. Expressing that as signs keeps it a single addition, so the
   * message reads like the arithmetic a person would write down, and a negative overall
   * scale is never needed (which would invert every term, not just the last).
   */
  const signs = Array.isArray(spec.signs)
    ? spec.signs.map((entry) => (entry === -1 || entry === '-1' || entry === '-' ? -1 : 1))
    : []
  if (fields.length === 0 || !['divide', 'product', 'sum', 'subtract', 'percent'].includes(op)) {
    ctx.skip('规则库配置的 expression 不完整：op 应为 divide/product/sum/subtract/percent，且需给出 fields')
    return
  }
  // Rows usually carry the detail lines and the header carries the aggregate, so a
  // factor stated only in the header would otherwise never enter the arithmetic.
  // Comparing the header's own figures is therefore a legitimate second case.
  // A row only counts when it contributes at least one of the expression's own
  // cells: otherwise every empty row would re-check the same header values and
  // report the same header finding once per row.
  const usable = ctx.input.rows.filter(
    (row) =>
      (filled(row.fields[resultField]) || fields.some((field) => filled(row.fields[field]))) &&
      filled(valueOf(ctx.input, row, resultField)) &&
      fields.every((field) => filled(valueOf(ctx.input, row, field))),
  )
  const headerUsable =
    filled(ctx.input.header[resultField]) && fields.every((field) => filled(ctx.input.header[field]))
  if (usable.length === 0 && !headerUsable) {
    ctx.skip(`材料没有同时填写「${resultField}」与 ${fields.join('、')} 的行，无法核对表达式`)
    return
  }
  const tolerance = optionalNumber(ctx.params, 'tolerance') ?? 0
  const label: Record<string, string> = {
    divide: fields.join(' ÷ '),
    product: fields.join(' × '),
    sum: fields.map((field, index) => `${signs[index] === -1 ? '−' : index === 0 ? '' : '+'}${field}`).join(' '),
    subtract: `${fields[0]} − ${fields.slice(1).join(' − ')}`,
    percent: `${fields.join(' ÷ ')} × 100`,
  }
  const round = (value: number): number => Number(value.toFixed(6))
  for (const row of usable) {
    const declared = numberOf(valueOf(ctx.input, row, resultField))
    const values = fields.map((field) => numberOf(valueOf(ctx.input, row, field)))
    if (declared === undefined || values.some((value) => value === undefined)) {
      ctx.add(
        locatorOf(row.row, resultField),
        `第 ${row.row} 行的「${resultField}」或 ${fields.join('、')} 中有无法解析为数值的值`,
        `「${resultField}」应等于 ${label[op] ?? op}`,
        '核对填写形式；本条只做算术核对',
      )
      continue
    }
    const numbers = values as number[]
    const first = numbers[0] as number
    const rest = numbers.slice(1)
    let expected: number
    switch (op) {
      case 'divide':
        expected = rest.reduce((total, value) => total / value, first)
        break
      case 'product':
        expected = numbers.reduce((total, value) => total * value, 1)
        break
      case 'sum':
        expected = numbers.reduce((total, value, index) => total + (signs[index] ?? 1) * value, 0)
        break
      case 'subtract':
        expected = rest.reduce((total, value) => total - value, first)
        break
      default:
        expected = (first / (rest[0] ?? 1)) * 100
        break
    }
    expected *= scale
    if (Math.abs(declared - expected) <= tolerance) continue
    ctx.add(
      locatorOf(row.row, resultField),
      `第 ${row.row} 行「${resultField}」填报 ${declared}，按 ${label[op] ?? op} 应为 ${round(expected)}`,
      `「${resultField}」应等于 ${label[op] ?? op}`,
      str(ctx.params, 'fix', '核对取数与计算口径；本条只做算术核对，不判断取数本身是否恰当'),
    )
  }

  // The aggregate case: when a factor lives only in the header, the header's own figures
  // are what there is to check. Run it only when no row could be checked, so a register
  // with a detail breakdown is never reported twice.
  if (usable.length > 0 || !headerUsable) return
  const headerDeclared = numberOf(ctx.input.header[resultField])
  const headerValues = fields.map((field) => numberOf(ctx.input.header[field]))
  if (headerDeclared === undefined || headerValues.some((value) => value === undefined)) {
    ctx.skip(`材料表头的「${resultField}」或 ${fields.join('、')} 无法解析为数值，无法核对表达式`)
    return
  }
  const numbers = headerValues as number[]
  const first = numbers[0] as number
  const rest = numbers.slice(1)
  let expectedHeader: number
  switch (op) {
    case 'divide':
      expectedHeader = rest.reduce((total, value) => total / value, first)
      break
    case 'product':
      expectedHeader = numbers.reduce((total, value) => total * value, 1)
      break
    case 'sum':
      expectedHeader = numbers.reduce((total, value, index) => total + (signs[index] ?? 1) * value, 0)
      break
    case 'subtract':
      expectedHeader = rest.reduce((total, value) => total - value, first)
      break
    default:
      expectedHeader = (first / (rest[0] ?? 1)) * 100
      break
  }
  expectedHeader *= scale
  if (Math.abs(headerDeclared - expectedHeader) <= tolerance) return
  ctx.add(
    locatorOf(undefined, resultField),
    `材料表头「${resultField}」为 ${headerDeclared}，按 ${label[op] ?? op} 应为 ${round(expectedHeader)}`,
    `表头「${resultField}」应等于 ${label[op] ?? op}`,
    str(ctx.params, 'fix', '核对取数与计算口径；本条只做算术核对，不判断取数本身是否恰当'),
  )
}
