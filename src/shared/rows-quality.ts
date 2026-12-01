/**
 * Process-quality style checks: capability indices, control limits, derived
 * day counts and shared-term evidence. Every criterion is read from the pack.
 */

import { diffMinutes, parseWallClock } from './datetime.ts'
import { filled, locatorOf, numberOf, optionalNumber, str, valueOf } from './rows-helpers.ts'
import type { CheckContext } from './rows-helpers.ts'

/** `capabilityIndex` — Cp and Cpk must follow from the limits, the mean and sigma. */
export function capabilityIndex(ctx: CheckContext): void {
  const cpField = str(ctx.params, 'cpField')
  const cpkField = str(ctx.params, 'cpkField')
  const uslField = str(ctx.params, 'uslField')
  const lslField = str(ctx.params, 'lslField')
  const stdDevField = str(ctx.params, 'stdDevField')
  const meanField = str(ctx.params, 'meanField')
  if ([cpField, cpkField, uslField, lslField, stdDevField, meanField].some((field) => field === '')) {
    ctx.skip('规则库未配置 Cp/Cpk 定义式所需的字段名，本条不执行')
    return
  }
  const tolerance = optionalNumber(ctx.params, 'tolerance') ?? 0
  const usable = ctx.input.rows.filter(
    (row) =>
      (filled(valueOf(ctx.input, row, cpField)) || filled(valueOf(ctx.input, row, cpkField))) &&
      filled(valueOf(ctx.input, row, uslField)) &&
      filled(valueOf(ctx.input, row, lslField)) &&
      filled(valueOf(ctx.input, row, stdDevField)) &&
      filled(valueOf(ctx.input, row, meanField)),
  )
  if (usable.length === 0) {
    ctx.skip(`材料没有同时填写「${uslField}」「${lslField}」「${stdDevField}」「${meanField}」与能力指数的行，无法核对定义式`)
    return
  }
  const round = (value: number): number => Number(value.toFixed(4))
  for (const row of usable) {
    const usl = numberOf(valueOf(ctx.input, row, uslField))
    const lsl = numberOf(valueOf(ctx.input, row, lslField))
    const sigma = numberOf(valueOf(ctx.input, row, stdDevField))
    const mean = numberOf(valueOf(ctx.input, row, meanField))
    if (usl === undefined || lsl === undefined || sigma === undefined || mean === undefined || sigma <= 0) {
      ctx.add(
        locatorOf(row.row, cpkField),
        `第 ${row.row} 行的规格限、标准差或均值无法用于计算（标准差须大于零）`,
        `Cp 与 Cpk 应由规格限、均值与标准差按定义式算出`,
        '核对填写形式与标准差取值',
      )
      continue
    }
    const expectedCp = (usl - lsl) / (6 * sigma)
    const expectedCpk = Math.min(usl - mean, mean - lsl) / (3 * sigma)
    const actualCp = numberOf(valueOf(ctx.input, row, cpField))
    const actualCpk = numberOf(valueOf(ctx.input, row, cpkField))
    if (actualCp !== undefined && Math.abs(actualCp - expectedCp) > tolerance) {
      ctx.add(
        locatorOf(row.row, cpField),
        `第 ${row.row} 行 Cp 填报 ${actualCp}，按 (${usl} − ${lsl}) / (6 × ${sigma}) 应为 ${round(expectedCp)}`,
        'Cp = (USL − LSL) / 6σ',
        '核对标准差口径：Cp/Cpk 用组内标准差，Pp/Ppk 用总体标准差；本条只做算术核对',
      )
      continue
    }
    if (actualCpk === undefined || Math.abs(actualCpk - expectedCpk) <= tolerance) continue
    ctx.add(
      locatorOf(row.row, cpkField),
      `第 ${row.row} 行 Cpk 填报 ${actualCpk}，按 min(USL − X̄, X̄ − LSL) / 3σ 应为 ${round(expectedCpk)}`,
      'Cpk = min(USL − X̄, X̄ − LSL) / 3σ',
      '核对标准差口径与均值；本条只做算术核对，不判断能力是否足够',
    )
  }
}

/**
 * `controlLimits` — the limits must follow from the centre line, the dispersion
 * statistic and the chart constants declared in the rule pack.
 */
export function controlLimits(ctx: CheckContext): void {
  const centerField = str(ctx.params, 'centerField')
  const rangeField = str(ctx.params, 'rangeField')
  const uclField = str(ctx.params, 'uclField')
  const lclField = str(ctx.params, 'lclField')
  const sizeField = str(ctx.params, 'sizeField')
  const rawTable = ctx.params.coefficients
  if (uclField === '' || lclField === '' || (centerField === '' && rangeField === '')) {
    ctx.skip('规则库未配置 centerField/rangeField 或控制限字段，本条不执行')
    return
  }
  if (typeof rawTable !== 'object' || rawTable === null || Array.isArray(rawTable)) {
    ctx.skip('规则库未配置 coefficients 常数表：控制图系数随图种变化，本引擎不硬编码')
    return
  }
  const table = rawTable as Record<string, unknown>
  const tolerance = optionalNumber(ctx.params, 'tolerance') ?? 0
  const usable = ctx.input.rows.filter(
    (row) => filled(valueOf(ctx.input, row, uclField)) && filled(valueOf(ctx.input, row, lclField)),
  )
  if (usable.length === 0) {
    ctx.skip(`材料没有「${uclField}」与「${lclField}」，无法核对控制限`)
    return
  }
  let checked = 0
  for (const row of usable) {
    const key = sizeField === '' ? '' : (valueOf(ctx.input, row, sizeField) ?? '').trim()
    const entry = table[key]
    const coefficients =
      typeof entry === 'object' && entry !== null && !Array.isArray(entry)
        ? (entry as Record<string, unknown>)
        : undefined
    if (coefficients === undefined) {
      ctx.add(
        locatorOf(row.row, uclField),
        `第 ${row.row} 行的子组大小「${key === '' ? '（未填）' : key}」在常数表中没有对应档位`,
        '子组大小应为常数表覆盖的档位之一',
        '补齐子组大小，或把该档位的系数加进规则的 coefficients；本条只核对档位是否在册',
      )
      continue
    }
    const center = centerField === '' ? undefined : numberOf(valueOf(ctx.input, row, centerField))
    const dispersion = rangeField === '' ? undefined : numberOf(valueOf(ctx.input, row, rangeField))
    if (center === undefined || dispersion === undefined) continue
    checked += 1
    const a2 = typeof coefficients.a2 === 'number' ? coefficients.a2 : undefined
    const d3 = typeof coefficients.d3 === 'number' ? coefficients.d3 : 0
    const d4 = typeof coefficients.d4 === 'number' ? coefficients.d4 : 0
    const expectedUcl = a2 !== undefined ? center + a2 * dispersion : d4 * dispersion
    const expectedLcl = a2 !== undefined ? center - a2 * dispersion : d3 * dispersion
    const actualUcl = numberOf(valueOf(ctx.input, row, uclField))
    const actualLcl = numberOf(valueOf(ctx.input, row, lclField))
    if (actualUcl === undefined || actualLcl === undefined) {
      ctx.add(
        locatorOf(row.row, uclField),
        `第 ${row.row} 行的控制限不是可解析的数值`,
        '控制限应为数值',
        '核对填写形式',
      )
      continue
    }
    const round = (value: number): number => Number(value.toFixed(6))
    if (Math.abs(actualUcl - expectedUcl) <= tolerance && Math.abs(actualLcl - expectedLcl) <= tolerance) continue
    ctx.add(
      locatorOf(row.row, uclField),
      `第 ${row.row} 行控制限为 [${round(actualLcl)}, ${round(actualUcl)}]，而按系数表应为 [${round(expectedLcl)}, ${round(expectedUcl)}]`,
      `控制限应等于中心线与系数、极差的组合（子组大小 ${key} 对应系数 ${JSON.stringify(coefficients)}）`,
      '核对子组大小、极差与控制限的取数；本条只按配置的系数表做算术核对，不判断过程是否受控',
    )
  }
  if (checked === 0) {
    ctx.skip(`材料缺少「${centerField}」或「${rangeField}」，无法核对控制限与系数的一致性`)
  }
}

/** `derivedDays` — a day count must equal a date gap less a third value. */
export function derivedDays(ctx: CheckContext): void {
  const daysField = str(ctx.params, 'daysField')
  const fromField = str(ctx.params, 'fromField')
  const toField = str(ctx.params, 'toField')
  const subtractField = str(ctx.params, 'subtractField')
  if (daysField === '' || fromField === '' || toField === '') {
    ctx.skip('规则库未配置 daysField、fromField 或 toField，本条不执行')
    return
  }
  const usable = ctx.input.rows.filter(
    (row) =>
      filled(valueOf(ctx.input, row, daysField)) &&
      filled(valueOf(ctx.input, row, fromField)) &&
      filled(valueOf(ctx.input, row, toField)) &&
      (subtractField === '' || filled(valueOf(ctx.input, row, subtractField))),
  )
  if (usable.length === 0) {
    ctx.skip(`材料没有同时填写「${daysField}」与起止日期的行，无法核对天数`)
    return
  }
  const tolerance = optionalNumber(ctx.params, 'tolerance') ?? 0
  for (const row of usable) {
    const declared = numberOf(valueOf(ctx.input, row, daysField))
    const from = parseWallClock(valueOf(ctx.input, row, fromField) ?? '')
    const to = parseWallClock(valueOf(ctx.input, row, toField) ?? '')
    const free = subtractField === '' ? 0 : numberOf(valueOf(ctx.input, row, subtractField))
    if (declared === undefined || from === undefined || to === undefined || free === undefined) {
      ctx.add(
        locatorOf(row.row, daysField),
        `第 ${row.row} 行的「${daysField}」或起止日期中有无法解析的值`,
        `「${daysField}」应等于起止日期之差${subtractField === '' ? '' : `减去「${subtractField}」`}`,
        '核对填写形式；本条只做算术核对',
      )
      continue
    }
    // The gap is computed in minutes and then expressed in days, so a span that starts and
    // ends on the same calendar day is measured properly. Using whole calendar days would
    // make every same-day span zero — a shift of eight hours would look like no time at all.
    // `diffMinutes` gives the absolute signed distance, which `WallClock.minutes` alone
    // cannot: that field holds only the time of day.
    const spanMinutes = diffMinutes(from, to)
    const derived = Math.max(0, spanMinutes / 1440 - free)
    const rounded = Number(derived.toFixed(6))
    if (Math.abs(rounded - declared) <= tolerance) continue
    ctx.add(
      locatorOf(row.row, daysField),
      `第 ${row.row} 行「${daysField}」填报 ${declared}，按「${toField}」${to.date}${to.hasTime ? ` ${to.time}` : ''} 减「${fromField}」${from.date}${from.hasTime ? ` ${from.time}` : ''}${subtractField === '' ? '' : ` 再减「${subtractField}」`} 应为 ${rounded} 天`,
      `「${daysField}」应等于起止时刻之差${subtractField === '' ? '' : `减去「${subtractField}」`}，单位为天`,
      '核对是否抄错或口径不同；本条只做算术核对，不判断起算口径是否正确',
    )
  }
}

/**
 * `sharedTerms` — two cells should share at least N terms.
 *
 * The weakest useful content check, and deliberately so: it looks for shared keywords
 * between a source text and its paraphrase, and reports only when there are none.
 * Paraphrase legitimately changes wording, so a finding means "these two columns look
 * unrelated, worth a human look" and never "the paraphrase is wrong". It also cannot
 * catch a paraphrase that is wrong while sharing vocabulary — a limit its rule's own
 * note states.
 */
export function sharedTerms(ctx: CheckContext): void {
  const leftField = str(ctx.params, 'leftField')
  const rightField = str(ctx.params, 'rightField')
  const minShared = optionalNumber(ctx.params, 'minShared') ?? 1
  if (leftField === '' || rightField === '') {
    ctx.skip('规则库未配置 leftField 或 rightField，本条不执行')
    return
  }
  const usable = ctx.input.rows.filter(
    (row) => filled(valueOf(ctx.input, row, leftField)) && filled(valueOf(ctx.input, row, rightField)),
  )
  if (usable.length === 0) {
    ctx.skip(`材料没有同时填写「${leftField}」与「${rightField}」的行，本条不适用`)
    return
  }
  /**
   * Break text into comparable terms. CJK text has no spaces, so runs of Han
   * characters become overlapping bigrams — which is what makes a shared keyword
   * visible without a dictionary — while Latin words and digit runs compare whole.
   */
  const terms = (text: string): Set<string> => {
    const out = new Set<string>()
    for (const word of text.toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?/g) ?? []) out.add(word)
    for (const run of text.match(/[\u4e00-\u9fff]+/g) ?? []) {
      if (run.length === 1) out.add(run)
      for (let index = 0; index + 1 < run.length; index += 1) out.add(run.slice(index, index + 2))
    }
    return out
  }
  for (const row of usable) {
    const left = terms(valueOf(ctx.input, row, leftField) ?? '')
    const right = terms(valueOf(ctx.input, row, rightField) ?? '')
    if (left.size === 0 || right.size === 0) continue
    let shared = 0
    for (const term of right) if (left.has(term)) shared += 1
    if (shared >= minShared) continue
    ctx.add(
      locatorOf(row.row, rightField),
      `第 ${row.row} 行「${rightField}」与「${leftField}」没有共同词（共同词 ${shared} 个，配置下限 ${minShared} 个）`,
      `「${rightField}」应与「${leftField}」在字面上相关`,
      str(
        ctx.params,
        'fix',
        '本条只提示两栏看不出关系、值得人工复核，不断言提炼有误；同义改写会拉低共同词数，可调整 minShared',
      ),
    )
  }
}
