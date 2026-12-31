/**
 * Standalone integrity check for the installed guide's local data. It uses
 * only the packaged snapshot and has no network or model dependency.
 */
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const guide = JSON.parse(await readFile(resolve(root, 'data/skills.json'), 'utf8'))
const failures = []
const check = (condition, message) => { if (!condition) failures.push(message) }
const HAN = /[\u3400-\u9fff]/u
const PLACEHOLDER = /TODO|TBD|待补充|待填写|占位文本|占位内容|placeholder|lorem ipsum/i
const SECTION_KEYS = ['what', 'how', 'design', 'why']
const EXPECTED_SOURCES = { pstack: 67, superpowers: 15, 'brooks-lint': 6, builtin: 5, local: 4, dshmarket: 1 }
const EXPECTED_TONES = new Set(['blue', 'violet', 'green', 'amber', 'ink', 'rose'])
const EXPECTED_MODES = { both: 37, manual: 60, auto: 1 }

check(guide.schemaVersion === 1, 'schemaVersion must be 1')
check(guide.readOnly === true, 'the data must declare readOnly: true')
check(Array.isArray(guide.sources) && guide.sources.length === 6, 'six source descriptors are required')
check(Array.isArray(guide.skills) && guide.skills.length === 98, 'exactly 98 guide entries are required')

const sourceIds = new Set()
for (const source of guide.sources || []) {
  check(typeof source.id === 'string' && source.id.length > 0 && !sourceIds.has(source.id), `duplicate or invalid source id: ${source.id}`)
  sourceIds.add(source.id)
  check(typeof source.label === 'string' && source.label.trim().length > 0, `source ${source.id} lacks a label`)
  check(typeof source.tagline === 'string' && HAN.test(source.tagline) && source.tagline.length >= 18, `source ${source.id} lacks a useful Chinese tagline`)
  check(EXPECTED_TONES.has(source.tone), `source ${source.id} has an unknown tone`)
}
for (const id of Object.keys(EXPECTED_SOURCES)) check(sourceIds.has(id), `missing source descriptor: ${id}`)

const names = new Set()
const countsBySource = Object.fromEntries(Object.keys(EXPECTED_SOURCES).map((id) => [id, 0]))
const countsByMode = { both: 0, manual: 0, auto: 0 }
for (const [index, skill] of (guide.skills || []).entries()) {
  const label = skill && typeof skill.name === 'string' ? skill.name : `#${index}`
  check(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skill.name || ''), `${label}: invalid skill name`)
  check(!names.has(skill.name), `${label}: duplicate skill name`)
  names.add(skill.name)
  check(Object.hasOwn(EXPECTED_SOURCES, skill.source), `${label}: unknown source ${skill.source}`)
  if (Object.hasOwn(countsBySource, skill.source)) countsBySource[skill.source] += 1
  check(Object.hasOwn(EXPECTED_MODES, skill.mode), `${label}: unknown invocation mode ${skill.mode}`)
  if (Object.hasOwn(countsByMode, skill.mode)) countsByMode[skill.mode] += 1
  check(skill.command === (skill.mode === 'auto' ? null : `/${skill.name}`), `${label}: command does not match invocation mode`)
  check(typeof skill.title === 'string' && HAN.test(skill.title) && skill.title.trim().length >= 2 && skill.title.length <= 18, `${label}: title must be a concise Chinese label`)
  check(typeof skill.origin === 'string' && skill.origin.trim().length >= 3 && HAN.test(skill.origin), `${label}: origin is missing`)
  check(typeof skill.summary === 'string' && HAN.test(skill.summary) && skill.summary.trim().length >= 22 && skill.summary.length <= 120, `${label}: summary must be one useful Chinese sentence (22–120 chars)`)
  check(Array.isArray(skill.keywords) && skill.keywords.length >= 3 && skill.keywords.length <= 5 && skill.keywords.every((keyword) => typeof keyword === 'string' && keyword.trim().length > 0), `${label}: expected 3–5 non-empty keywords`)
  check(new Set(skill.keywords || []).size === (skill.keywords || []).length, `${label}: duplicate keywords`)
  check(skill.sections && typeof skill.sections === 'object', `${label}: missing sections`)
  const sections = skill.sections || {}
  check(JSON.stringify(Object.keys(sections)) === JSON.stringify(SECTION_KEYS), `${label}: sections must be exactly what/how/design/why in that order`)
  const bodies = []
  for (const key of SECTION_KEYS) {
    const text = sections[key]
    check(typeof text === 'string' && HAN.test(text), `${label}.${key}: missing Chinese prose`)
    if (typeof text !== 'string') continue
    const trimmed = text.trim()
    check(trimmed.length >= 55 && trimmed.length <= 760, `${label}.${key}: expected substantive prose (got ${trimmed.length} chars)`)
    check(!PLACEHOLDER.test(trimmed), `${label}.${key}: placeholder text is forbidden`)
    check(/[。！？]/u.test(trimmed), `${label}.${key}: should read as complete sentences`)
    check(trimmed !== skill.summary, `${label}.${key}: repeats the card summary`)
    bodies.push(trimmed)
  }
  check(new Set(bodies).size === bodies.length, `${label}: sections repeat each other`)
  const how = typeof sections.how === 'string' ? sections.how : ''
  if (skill.mode === 'auto') {
    check(how.includes('自动'), `${label}: model-only skill must explain automatic invocation`)
    check(!how.includes(`/${skill.name}`), `${label}: model-only skill should not advertise a slash command`)
  } else {
    check(how.includes(`/${skill.name}`), `${label}: how-to must show /${skill.name}`)
    if (skill.mode === 'manual') check(/不会自动|不会按描述自动|模型不会/.test(how) && (how.includes('手动') || how.includes('输入 `/' + skill.name) || how.includes('输入 /' + skill.name)), `${label}: user-only skill must say the model will not auto-select it`)
    else check(how.includes('自动'), `${label}: both-surface skill must mention automatic triggering`)
  }
  check(!PLACEHOLDER.test(skill.summary || ''), `${label}: placeholder summary is forbidden`)
}

for (const [id, expected] of Object.entries(EXPECTED_SOURCES)) {
  check(countsBySource[id] === expected, `${id}: expected ${expected} entries, found ${countsBySource[id]}`)
}
for (const [mode, expected] of Object.entries(EXPECTED_MODES)) {
  check(countsByMode[mode] === expected, `${mode}: expected ${expected} entries, found ${countsByMode[mode]}`)
}

if (failures.length > 0) {
  console.error(`data validation failed with ${failures.length} issue(s):`)
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

console.log(`data ok: ${guide.skills.length} entries across ${guide.sources.length} sources`)
console.log(`  by source: ${JSON.stringify(countsBySource)}`)
console.log(`  by invocation: ${JSON.stringify(countsByMode)}`)
