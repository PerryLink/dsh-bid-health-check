#!/usr/bin/env node
// Explicit 11-language README sync gate: verifies all 11 standard hyphenated
// README files exist, share the canonical 11-language switcher, section count,
// DSH install command(s), and configuration keys.
// Read-only; zero third-party dependencies.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))

const EXPECTED_FILES = [
  'README.md',
  'README-zh-TW.md',
  'README-en.md',
  'README-ja.md',
  'README-ko.md',
  'README-hi.md',
  'README-es.md',
  'README-pt.md',
  'README-fr.md',
  'README-de.md',
  'README-ru.md',
]

const CANONICAL_SWITCHER =
  '[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)'

const CONFIG_HEADING_RE =
  /^##\s+(?:Configuration|Config|Configuración|Configuração|Konfiguration|Конфигурация|Настройка|配置|配置项|配置说明|設定|설정|कॉन्फ़िगरेशन|कॉन्फ़िगर)(?:\s|$)/iu
const SEPARATOR_ROW_RE = /^\|\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/u
const INSTALL_RE = /\b(?:dsh|dsh1024)\s+plugin\s+(?:--profile\s+\S+\s+add|install)\s+[^\r\n`"|)]+/gu

const sectionCount = (text) => (text.match(/^## /gmu) ?? []).length

const extractInstallCommands = (text) => {
  const matches = text.match(INSTALL_RE) ?? []
  return [...new Set(matches.map((m) => m.replace(/\s+#.*$/u, '').trim()).filter(Boolean))]
}

const extractConfigSection = (text) => {
  const lines = text.split(/\r?\n/u)
  const start = lines.findIndex((line) => CONFIG_HEADING_RE.test(line.trim()))
  if (start === -1) return null
  const end = lines.findIndex((line, idx) => idx > start && /^##\s+/u.test(line))
  return lines.slice(start + 1, end === -1 ? undefined : end)
}

const extractTableKeys = (sectionLines) => {
  const keys = []
  let hasTable = false
  for (let i = 0; i < sectionLines.length; i++) {
    const line = sectionLines[i].trim()
    if (!line.startsWith('|')) continue
    const nextLine = (sectionLines[i + 1] ?? '').trim()
    if (SEPARATOR_ROW_RE.test(nextLine)) {
      hasTable = true
      i++
      continue
    }
    if (SEPARATOR_ROW_RE.test(line)) continue
    hasTable = true
    const cells = line.split('|').map((cell) => cell.trim())
    const rawKey = cells[1]
    if (!rawKey || /^[\s:-]+$/u.test(rawKey)) continue
    const tokens = [...rawKey.matchAll(/`([^`]+)`/gu)].map((m) => m[1].trim()).filter(Boolean)
    if (tokens.length > 0) keys.push(...tokens)
    else keys.push(rawKey.replace(/[*_]/gu, '').trim())
  }
  return { hasTable, keys: [...new Set(keys)] }
}

const extractProseConfigKeys = (sectionLines) => {
  const keys = []
  let inFence = false
  for (const rawLine of sectionLines) {
    const line = rawLine.trim()
    if (line.startsWith('```')) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    if (!/^[-*]\s+/u.test(line)) continue
    const firstToken = line.match(/^[-*]\s+`([a-zA-Z0-9_.-]+)`/u)
    if (firstToken) keys.push(firstToken[1])
  }
  return [...new Set(keys)]
}

const failures = []
const contents = new Map()

for (const file of EXPECTED_FILES) {
  const filePath = path.join(root, file)
  if (!existsSync(filePath)) {
    failures.push(`${file} is missing`)
    continue
  }
  const text = readFileSync(filePath, 'utf8')
  if (text.trim() === '') {
    failures.push(`${file} is empty`)
    continue
  }
  contents.set(file, text)
}

const sourceText = contents.get('README.md')
if (!sourceText) {
  console.error('readme-sync failed:')
  for (const f of failures) console.error(`  - ${f}`)
  process.exit(1)
}

const expectedSections = sectionCount(sourceText)
const expectedInstalls = extractInstallCommands(sourceText)
const sourceConfigLines = extractConfigSection(sourceText)
const sourceTable = sourceConfigLines ? extractTableKeys(sourceConfigLines) : { hasTable: false, keys: [] }
const sourceProseKeys = !sourceTable.hasTable && sourceConfigLines ? extractProseConfigKeys(sourceConfigLines) : []
const expectedKeys = sourceTable.hasTable ? sourceTable.keys : sourceProseKeys

for (const file of EXPECTED_FILES) {
  const text = contents.get(file)
  if (!text) continue

  if (!text.includes(CANONICAL_SWITCHER)) {
    failures.push(`${file}: missing canonical 11-language switcher`)
  }

  const count = sectionCount(text)
  if (count !== expectedSections) {
    failures.push(`${file}: ${count} '## ' sections, expected ${expectedSections}`)
  }

  for (const cmd of expectedInstalls) {
    if (!text.includes(cmd)) {
      failures.push(`${file}: missing install command "${cmd}"`)
    }
  }

  if (expectedKeys.length > 0) {
    const fileConfigLines = extractConfigSection(text)
    const fileTable = fileConfigLines ? extractTableKeys(fileConfigLines) : { hasTable: false, keys: [] }
    if (sourceTable.hasTable && fileTable.hasTable) {
      const targetSet = new Set(fileTable.keys)
      for (const key of expectedKeys) {
        if (!targetSet.has(key)) {
          failures.push(`${file}: missing config table key "${key}"`)
        }
      }
    } else {
      for (const key of expectedKeys) {
        if (!text.includes(`\`${key}\``) && !text.includes(key)) {
          failures.push(`${file}: missing config key "${key}"`)
        }
      }
    }
  }
}

if (failures.length > 0) {
  console.error('readme-sync failed:')
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

const installSummary = expectedInstalls.length > 0 ? `${expectedInstalls.length} install command(s)` : 'install command N/A'
console.log(
  `readme-sync: all ${EXPECTED_FILES.length} READMEs share ${expectedSections} sections, ${installSummary}, canonical 11-language switcher, and ${expectedKeys.length} config key(s)`,
)
