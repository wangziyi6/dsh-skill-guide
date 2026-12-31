/**
 * Authoring-time, read-only coverage audit against the installed plugin files.
 * It only reads skill frontmatter to recover names and invocation policy; it
 * never runs bundled scripts and never writes to the profile. Five DSH
 * built-in/runtime skills and the dshmarket virtual skill are registered from
 * code rather than a filesystem skill root, so their expected names and modes
 * are verified against the curated snapshot directly.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const guide = JSON.parse(readFileSync(resolve(root, 'data/skills.json'), 'utf8'))
const profileDir = process.env.DSH_PROFILE_DIR || join(homedir(), '.dsh', 'profiles', 'desktop')
const modules = join(profileDir, 'node_modules')
const workbuddy = join(homedir(), '.workbuddy', 'skills')
const failures = []

function frontmatterOf(text) {
  return text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || ''
}

function policyOf(text) {
  const fm = frontmatterOf(text)
  const disableModel = /^disable-model-invocation:\s*(true|yes|on|1)\s*$/im.test(fm)
  const disableUser = /^user-invocable:\s*(false|no|off|0)\s*$/im.test(fm)
  if (disableModel && disableUser) return 'none'
  if (disableModel) return 'manual'
  if (disableUser) return 'auto'
  return 'both'
}

function scanRoot(label, dir, predicate = () => true) {
  if (!existsSync(dir)) {
    failures.push(`${label}: missing source directory ${dir}`)
    return []
  }
  const found = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const file = join(dir, entry.name, 'SKILL.md')
    if (!existsSync(file)) continue
    const text = readFileSync(file, 'utf8')
    const fm = frontmatterOf(text)
    if (!/^name:\s*\S+/m.test(fm) || !predicate(entry.name, fm, text)) continue
    found.push({ name: entry.name, mode: policyOf(text) })
  }
  return found.sort((left, right) => left.name.localeCompare(right.name, 'en'))
}

const pstackBase = join(modules, 'dsh-pstack')
const slices = [
  { label: 'pstack/core', source: 'pstack', items: scanRoot('pstack/core', join(pstackBase, 'dist', 'pstack', 'skills')) },
  { label: 'pstack/authored', source: 'pstack', items: scanRoot('pstack/authored', join(pstackBase, 'dist', 'skills', 'authored')) },
  { label: 'pstack/vendored', source: 'pstack', items: scanRoot('pstack/vendored', join(pstackBase, 'dist', 'skills', 'vendored')) },
  { label: 'superpowers', source: 'superpowers', items: scanRoot('superpowers', join(modules, '@wenaixi', 'dsh-superpower', 'skills')) },
  { label: 'brooks-lint', source: 'brooks-lint', items: scanRoot('brooks-lint', join(modules, 'brooks-lint', 'skills')) },
  {
    label: 'local',
    source: 'local',
    // WorkBuddy's empty-description ima-skills never reaches DSH's catalog.
    items: scanRoot('local', workbuddy, (_, fm) => {
      const match = fm.match(/^description:\s*(.*)$/m)
      return Boolean(match && match[1].trim().replace(/^["']|["']$/g, '').length > 0)
    }),
  },
]

for (const { label, source, items } of slices) {
  for (const item of items) {
    const record = guide.skills.find((skill) => skill.name === item.name && skill.source === source)
    if (!record) failures.push(`${label}/${item.name}: loaded in DSH but missing from guide`)
    else if (record.mode !== item.mode) failures.push(`${label}/${item.name}: effective mode ${item.mode}, guide says ${record.mode}`)
  }
}

const builtin = ['dsh-doc', 'dsh-upgrade-plugin', 'office', 'computer-use', 'diagnose-windows-sandbox-acl']
const virtual = ['dsh-market-install-card']
for (const name of builtin) {
  const record = guide.skills.find((skill) => skill.name === name)
  if (!record || record.source !== 'builtin' || record.mode !== 'both') failures.push(`builtin/${name}: expected builtin record with mode both`)
}
for (const name of virtual) {
  const record = guide.skills.find((skill) => skill.name === name)
  if (!record || record.source !== 'dshmarket' || record.mode !== 'auto') failures.push(`dshmarket/${name}: expected auto-only record`)
}

console.log(`source audit root: ${profileDir}`)
for (const { label, items } of slices) {
  const counts = { both: 0, manual: 0, auto: 0 }
  for (const item of items) counts[item.mode] += 1
  console.log(`  ${label.padEnd(17)} ${String(items.length).padStart(2)}  ${JSON.stringify(counts)}`)
}
console.log(`  ${'builtin'.padEnd(17)} ${builtin.length}  (registered from packaged code)`)
console.log(`  ${'dshmarket'.padEnd(17)} ${virtual.length}  (virtual model-only skill)`)
const total = slices.reduce((sum, slice) => sum + slice.items.length, 0) + builtin.length + virtual.length
console.log(`  ${'total'.padEnd(17)} ${total}`)

if (failures.length > 0) {
  console.error(`source audit failed with ${failures.length} issue(s):`)
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}
if (total !== guide.skills.length) failures.push(`audited ${total} loaded skills, guide has ${guide.skills.length}`)
if (failures.length > 0) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log('source audit ok: every discovered runtime skill has a matching guide entry and invocation mode')
