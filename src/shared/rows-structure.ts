/**
 * Structure checks: reference versions, consistency within a group, ordered
 * sequences and prefixed identifiers.
 */

import { filled, locatorOf, optionalNumber, str, stringList, valueOf } from './rows-helpers.ts'
import type { CheckContext } from './rows-helpers.ts'
import type { Row } from './rows-types.ts'

/** Find a version marker in text such as `PFMEA-001 V2` or `CP-003 版本B`. */
export function versionToken(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined
  const match =
    /(?:^|[\s(（[【])(?:版本|版次|rev(?:ision)?|ver(?:sion)?|v)\s*[:：]?\s*([A-Za-z]?\d+(?:\.\d+)?)\s*(?:版)?\s*$/i.exec(
      raw.trim(),
    )
  return match?.[1]
}

/** `referenceVersion` — a cited revision must match the document's current one. */
export function referenceVersion(ctx: CheckContext): void {
  const referenceField = str(ctx.params, 'referenceField')
  const sameVersionField = str(ctx.params, 'sameVersionField')
  const actualCandidates = stringList(ctx.params, 'actualVersionField', 'actualVersionField')
  if (referenceField === '') {
    ctx.skip('规则库未配置 referenceField，本条不执行')
    return
  }
  if (sameVersionField === '' && actualCandidates.length === 0) {
    ctx.skip('规则库未配置 sameVersionField 或 actualVersionField，本条不执行')
    return
  }
  const usable = ctx.input.rows.filter((row) => filled(row.fields[referenceField]))
  if (usable.length === 0) {
    ctx.skip(`材料没有「${referenceField}」列或该列全为空，无法核对引用版本`)
    return
  }
  const currentVersion = (row: Row): string => {
    for (const candidate of actualCandidates) {
      const value = (row.fields[candidate] ?? '').trim()
      if (value !== '') return versionToken(value) ?? value
    }
    for (const candidate of actualCandidates) {
      const value = (ctx.input.header[candidate] ?? '').trim()
      if (value !== '') return versionToken(value) ?? value
    }
    return ''
  }
  const strip = (value: string): string => value.replace(/^[vV]/, '').trim().toLowerCase()
  let compared = 0
  for (const row of usable) {
    const expected = currentVersion(row)
    const declared =
      sameVersionField === ''
        ? versionToken(row.fields[referenceField])
        : (row.fields[sameVersionField] ?? '').trim()
    if (declared === undefined || declared === '' || expected === '') {
      ctx.add(
        locatorOf(row.row, referenceField),
        `第 ${row.row} 行引用了「${row.fields[referenceField]}」，但无法确定其版本或文件的现行版本`,
        '引用中应能看清版本，且文件应有可比的现行版本',
        '把引用版本单列一栏（sameVersionField），或在表头提供文件实际版本；本条只做版本串比对',
      )
      continue
    }
    compared += 1
    if (strip(declared) === strip(expected)) continue
    ctx.add(
      locatorOf(row.row, referenceField),
      `第 ${row.row} 行引用的版本「${declared}」与文件现行版本「${expected}」不一致`,
      '引用的版本应与该文件的现行版本一致',
      '核对是否还停在上一版；本条只比对版本串，不判断该引用应当指向哪一版',
    )
  }
  if (compared === 0) {
    ctx.skip(`材料中的「${referenceField}」既没有单独的版本栏，也没有可识别的版本串，无法核对引用版本`)
  }
}

/** `sameVersionWithinGroup` — rows naming one controlled document must agree on its revision. */
export function sameVersionWithinGroup(ctx: CheckContext): void {
  const groupField = str(ctx.params, 'groupField')
  const versionField = str(ctx.params, 'versionField')
  if (groupField === '' || versionField === '') {
    ctx.skip('规则库未配置 groupField 或 versionField，本条不执行')
    return
  }
  const groups = new Map<string, { version: string; row: Row }[]>()
  for (const row of ctx.input.rows) {
    const group = (valueOf(ctx.input, row, groupField) ?? '').trim()
    const version = (valueOf(ctx.input, row, versionField) ?? '').trim()
    if (group === '' || version === '') continue
    const bucket = groups.get(group)
    if (bucket === undefined) groups.set(group, [{ version, row }])
    else bucket.push({ version, row })
  }
  if (groups.size === 0) {
    ctx.skip(`材料没有同时填写「${groupField}」与「${versionField}」的行，本条不适用`)
    return
  }
  const withSeveral = [...groups.entries()].filter(([, entries]) => entries.length > 1)
  if (withSeveral.length === 0) {
    ctx.skip(`材料中没有「${groupField}」出现多行的情况，无法核对版本是否一致`)
    return
  }
  for (const [group, entries] of withSeveral) {
    const versions = [...new Set(entries.map((entry) => entry.version))]
    if (versions.length <= 1) continue
    const first = entries[0] as { version: string; row: Row }
    ctx.add(
      locatorOf(first.row.row, versionField),
      `「${groupField}」为「${group}」的行声明了 ${versions.length} 个不同版本：${versions.join(' / ')}`,
      '同一份受控文件在同一台账内应只有一个版本',
      '核对是否该文件只被部分修订（版本未同步），或版本栏填写有误',
    )
  }
}

/** `monotonicSequence` — the configured order's items must appear in that order. */
export function monotonicSequence(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const order = stringList(ctx.params, 'order', 'order')
  if (field === '') {
    ctx.skip('规则库未配置 field，本条不执行')
    return
  }
  if (order.length === 0) {
    ctx.skip('规则库未配置 order：环节清单与顺序由本机构管理办法规定，本引擎不硬编码')
    return
  }
  const rankOf = (value: string): number => {
    const trimmed = value.trim()
    const exact = order.indexOf(trimmed)
    if (exact >= 0) return exact
    // Tolerate a stage written with a trailing note: `招标（二次）` matches `招标`.
    return order.findIndex((candidate) => trimmed.startsWith(candidate))
  }
  const seen: { row: number; value: string; rank: number }[] = []
  for (const row of ctx.input.rows) {
    const value = (valueOf(ctx.input, row, field) ?? '').trim()
    if (value === '') continue
    const rank = rankOf(value)
    if (rank < 0) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」为「${value}」，不在本机构配置的顺序表中`,
        `「${field}」应为顺序表中的环节之一：${order.join(' → ')}`,
        '核对该环节名称，或把本机构的环节补进顺序表；本条只按配置的顺序表核对',
      )
      continue
    }
    seen.push({ row: row.row, value, rank })
  }
  if (seen.length === 0) {
    ctx.skip(`材料没有可识别的「${field}」值，本条不适用`)
    return
  }
  for (let index = 1; index < seen.length; index += 1) {
    const previous = seen[index - 1] as { row: number; value: string; rank: number }
    const current = seen[index] as { row: number; value: string; rank: number }
    if (current.rank >= previous.rank) continue
    ctx.add(
      locatorOf(current.row, field),
      `第 ${current.row} 行「${field}」为「${current.value}」，出现在第 ${previous.row} 行的「${previous.value}」之后，与配置顺序相反`,
      `台账应按 ${order.join(' → ')} 的顺序登记`,
      '核对是否漏登记了中间环节，或两行的顺序填反；本条只按配置的顺序表核对',
    )
  }
}

/** `prefixOf` — a code's stated components must be its successive prefixes. */
export function prefixOf(ctx: CheckContext): void {
  const field = str(ctx.params, 'field')
  const components = stringList(ctx.params, 'components', 'components')
  const digits = optionalNumber(ctx.params, 'digits')
  if (field === '' || components.length === 0) {
    ctx.skip('规则库未配置 field 或 components，本条不执行')
    return
  }
  const usable = ctx.input.rows.filter((row) => filled(row.fields[field]))
  if (usable.length === 0) {
    ctx.skip(`材料没有「${field}」列，本条不适用`)
    return
  }
  for (const row of usable) {
    const code = (valueOf(ctx.input, row, field) ?? '').replace(/\s/g, '')
    if (digits !== undefined && digits > 0 && code.length !== digits) {
      ctx.add(
        locatorOf(row.row, field),
        `第 ${row.row} 行「${field}」为「${code}」，共 ${code.length} 位，不是 ${digits} 位`,
        `「${field}」应为 ${digits} 位数字`,
        '核对位数；本条只核对层级结构，不判断归类是否正确',
      )
      continue
    }
    let previousLength = 0
    let broken = false
    for (const component of components) {
      const stated = (valueOf(ctx.input, row, component) ?? '').replace(/\s/g, '')
      if (stated === '') continue
      if (!code.startsWith(stated)) {
        ctx.add(
          locatorOf(row.row, component),
          `第 ${row.row} 行「${component}」为「${stated}」，不是「${field}」（${code}）的前缀`,
          `「${component}」应与「${field}」的前几位一致`,
          '核对层级填写；本条只核对前缀关系，不判断归类是否正确',
        )
        broken = true
        break
      }
      if (stated.length <= previousLength) {
        ctx.add(
          locatorOf(row.row, component),
          `第 ${row.row} 行「${component}」为「${stated}」，不比上一级更细（上一级 ${previousLength} 位）`,
          '层级应由粗到细、位数递增',
          '核对层级填写；本条只核对层级顺序，不判断归类是否正确',
        )
        broken = true
        break
      }
      previousLength = stated.length
    }
    if (broken) continue
  }
}
