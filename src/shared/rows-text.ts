/**
 * Text, header and conditional checks.
 *
 * Text contains/length checks, checks about the material header scalars, and
 * checks that only apply when another field or column meets a condition.
 */

import { columnExists, filled, locatorOf, optionalNumber, str, stringList, valueOf } from './rows-helpers.ts'
import type { CheckContext } from './rows-helpers.ts'

/** `textContains` — the cell should contain all the configured terms. */
export function textContains(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const terms = stringList(ctx.params, 'terms', 'terms')
  if (field === '' || terms.length === 0) {
    ctx.skip('规则库未配置 field 或 terms，本条不执行')
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const row of ctx.input.rows) {
    const text = valueOf(ctx.input, row, field) ?? ''
    if (text === '') continue
    const missing = terms.filter((term) => !text.includes(term))
    if (missing.length === 0) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」中未见 ${missing.join('、')}`,
      `「${field}」应包含 ${terms.join('、')}`,
      str(ctx.params, 'fix', '核对是否遗漏；本条只核对字面是否出现，不判断表述是否恰当'),
    )
  }
}

/** `containsAny` — the cell must not contain any of the configured terms. */
export function containsAny(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const terms = stringList(ctx.params, 'terms', 'terms')
  if (field === '' || terms.length === 0) {
    ctx.skip('规则库未配置 field 或 terms，本条不执行')
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const row of ctx.input.rows) {
    const text = valueOf(ctx.input, row, field) ?? ''
    if (text === '') continue
    const hit = terms.find((term) => text.includes(term))
    if (hit === undefined) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」中残留占位符「${hit}」`,
      `「${field}」应填写实际内容，不含未替换的占位符`,
      str(ctx.params, 'fix', '核对是否直接照抄了模板'),
    )
  }
}

/** `length` — the cell's length must sit inside a configured range. */
export function lengthCheck(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  const max = optionalNumber(ctx.params, 'maxLength')
  const min = optionalNumber(ctx.params, 'minLength')
  if (max === undefined && min === undefined) {
    ctx.skip(`规则库未配置 maxLength 或 minLength：「${field}」的长度限制属本机构口径，本条不执行`)
    return
  }
  for (const row of ctx.input.rows) {
    const value = valueOf(ctx.input, row, field) ?? ''
    if (value === '') continue
    const count = [...value].length
    if (max !== undefined && count > max) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」共 ${count} 字，超过配置上限 ${max} 字`,
        `「${field}」应不超过 ${max} 字`,
        str(ctx.params, 'fix', '核对长度限制来源；本条的上下限来自本机构配置'),
      )
      continue
    }
    if (min === undefined || count >= min) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」共 ${count} 字，少于配置下限 ${min} 字`,
      `「${field}」应不少于 ${min} 字`,
      str(ctx.params, 'fix', '核对是否漏填；本条的上下限来自本机构配置'),
    )
  }
}

/** `minLength` — the cell must hold at least N characters. */
export function minLength(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const min = optionalNumber(ctx.params, 'minLength')
  if (field === '' || min === undefined || min <= 0) {
    ctx.skip('规则库未配置 field 或 minLength，本条不执行')
    return
  }
  if (!columnExists(ctx.input, field)) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const row of ctx.input.rows) {
    const value = (valueOf(ctx.input, row, field) ?? '').trim()
    if (value === '') continue
    const count = [...value].length
    if (count >= min) continue
    ctx.add(
      locatorOf(row.row, field),
      `第 ${row.row} 行「${field}」只有 ${count} 字，短于配置下限 ${min} 字`,
      `「${field}」应至少有 ${min} 字`,
      str(ctx.params, 'fix', '核对是否真的是摘录；本条只核对长度，不判断内容是否忠实于原文'),
    )
  }
}

/** `headerPresence` — the material's header must carry the named fields. */
export function headerPresence(ctx: CheckContext): void {
  const fields = stringList(ctx.params, 'fields', 'fields')
  if (fields.length === 0) {
    ctx.skip('规则库未配置 fields，本条不执行')
    return
  }
  const missing = fields.filter((field) => !filled(ctx.input.header[field]))
  if (missing.length === 0) return
  ctx.add(
    locatorOf(undefined, missing[0] as string),
    `材料表头缺少 ${missing.join('、')}`,
    `表头应提供 ${fields.join('、')}`,
    str(ctx.params, 'fix', '补齐表头字段；本条只核对表头是否声明，不判断内容是否恰当'),
  )
}

/** `headerEnum` — a header value must come from the configured vocabulary. */
export function headerEnum(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const values = stringList(ctx.params, 'values', 'values')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  const actual = (ctx.input.header[field] ?? '').trim()
  if (actual === '') {
    ctx.skip(`材料表头未提供「${field}」，本条不适用`)
    return
  }
  if (values.length === 0) {
    ctx.skip(`规则库未配置 values：「${field}」的取值口径由顾客或本机构规定，本引擎不硬编码`)
    return
  }
  if (values.includes(actual)) return
  ctx.add(
    locatorOf(undefined, field),
    `材料表头「${field}」的值为「${actual}」`,
    `「${field}」应为 ${values.join(' / ')} 之一`,
    '核对取值来源；本条只核对是否在册，不判断该取值本身是否恰当',
  )
}

/**
 * `conditionalPresence` — when the condition field is met, the listed fields must be
 * filled. The condition can be "not blank" (the default), "one of these values", or
 * "matches this pattern".
 */
export function conditionalPresence(ctx: CheckContext): void {
  const conditionField = str(ctx.params, 'conditionField')
  const required = stringList(ctx.params, 'requiredFields', 'requiredFields')
  if (conditionField === '' || required.length === 0) {
    ctx.skip('规则库未配置 conditionField 或 requiredFields，本条不执行')
    return
  }
  const values = stringList(ctx.params, 'conditionValues', 'conditionValues')
  const pattern = str(ctx.params, 'conditionPattern')
  let matcher: RegExp | undefined
  if (pattern !== '') {
    try {
      matcher = new RegExp(pattern)
    } catch (error) {
      ctx.skip(`规则库配置的 conditionPattern 不是合法正则：${error instanceof Error ? error.message : String(error)}`)
      return
    }
  }
  const triggered = ctx.input.rows.filter((row) => {
    const value = (valueOf(ctx.input, row, conditionField) ?? '').trim()
    if (value === '') return false
    if (values.length > 0) return values.some((candidate) => candidate === value)
    if (matcher !== undefined) return matcher.test(value)
    return true
  })
  if (triggered.length === 0) {
    ctx.skip(`材料中没有满足「${conditionField}」条件的行，本条不适用`)
    return
  }
  for (const row of triggered) {
    // A row-level condition requires the row itself to carry the field; a value
    // that exists only in the material header cannot stand in for every row.
    const missing = required.filter((field) => !filled(row.fields[field]))
    if (missing.length === 0) continue
    ctx.add(
      locatorOf(row.row, conditionField),
      `第 ${row.row} 行「${conditionField}」为「${valueOf(ctx.input, row, conditionField)}」，但缺 ${missing.join('、')}`,
      `满足该条件的行应同时填写 ${required.join('、')}`,
      str(ctx.params, 'fix', '补齐；本条只核对字段是否存在，不判断内容是否恰当'),
    )
  }
}

/** `highRiskEvidence` — a row whose requirement matches a keyword must carry evidence. */
export function highRiskEvidence(ctx: CheckContext): void {
  const keywords = stringList(ctx.params, 'highRiskKeywords', 'highRiskKeywords')
  if (keywords.length === 0) {
    ctx.skip('规则库未配置 highRiskKeywords：哪些条款属于高风险取决于招标文件本身，本引擎不硬编码')
    return
  }
  const evidenceField = str(ctx.params, 'evidenceField', 'evidence')
  const requirementField = str(ctx.params, 'requirementField', 'requirement')
  const matching = ctx.input.rows.filter((row) => {
    const text = valueOf(ctx.input, row, requirementField) ?? ''
    return text !== '' && keywords.some((keyword) => text.includes(keyword))
  })
  if (matching.length === 0) {
    ctx.skip(`材料中没有命中高风险关键词（${keywords.join('、')}）的条款，本条不适用`)
    return
  }
  for (const row of matching) {
    if (filled(valueOf(ctx.input, row, evidenceField))) continue
    const text = valueOf(ctx.input, row, requirementField) ?? ''
    const hit = keywords.find((keyword) => text.includes(keyword))
    ctx.add(
      locatorOf(row.row, evidenceField),
      `第 ${row.row} 行的要求命中高风险关键词「${hit}」，但未填写证明材料`,
      `命中 ${keywords.join(' / ')} 的条款应填写证明材料`,
      '补填证明材料或页码；本条只核对是否填写，不判断证明材料是否有效',
    )
  }
}
