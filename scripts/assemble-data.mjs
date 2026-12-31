/**
 * Assemble the curated Chinese guide fragments into the one local data file
 * shipped by the bundle. This is an authoring-time tool; the installed plugin
 * only reads data/skills.json.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = async (relative) => JSON.parse(await readFile(resolve(root, relative), 'utf8'))

const SOURCES = [
  {
    id: 'pstack',
    label: 'pstack',
    tagline: '把资深工程师的判断写成可以随时调用的工作流程：先想清楚、做深一点，再写出更少但更好的代码。',
    tone: 'blue',
  },
  {
    id: 'superpowers',
    label: 'Superpowers',
    tagline: '一套完整的软件开发纪律，从头脑风暴、写计划、隔离工作区，到测试驱动、系统调试和完成前验证。',
    tone: 'violet',
  },
  {
    id: 'brooks-lint',
    label: 'brooks-lint',
    tagline: '借十四本经典工程书的框架，从代码、架构、债务、测试与形式化验证几个维度审视工程质量。',
    tone: 'green',
  },
  {
    id: 'builtin',
    label: '内置',
    tagline: '随运行版 DeepSeek Harness 交付的内置与运行时技能，覆盖文档、Office、桌面操作和 Windows 沙箱自诊断。',
    tone: 'amber',
  },
  {
    id: 'local',
    label: '本机用户',
    tagline: '从本机 WorkBuddy 技能目录加载的个人工具：邮件简报、密钥管理、服务器安全巡检与技能制作。',
    tone: 'ink',
  },
  {
    id: 'dshmarket',
    label: 'dshmarket',
    tagline: '社区市场插件贡献给模型的唯一虚拟技能，让插件推荐变成用户可以自行确认的一键安装卡片。',
    tone: 'rose',
  },
]

const ORIGINS = {
  pstackCore: 'dsh-pstack · 核心技能',
  pstackAuthored: 'dsh-pstack · 自编技能',
  pstackVendored: 'dsh-pstack · 移植技能',
  superpowers: 'Superpowers · 工程纪律',
  brooks: 'brooks-lint · 质量评审',
  local: '本机 WorkBuddy · 用户技能',
  market: 'dshmarket · 社区市场',
}

const BUILTIN = {
  'dsh-doc': 'DSH 内置 · 运行版文档',
  'dsh-upgrade-plugin': 'DSH 内置 · 兼容性',
  office: 'DSH 内置 · 文档工作流',
  'computer-use': 'DSH 运行时 · CUA 规则',
  'diagnose-windows-sandbox-acl': 'DSH 内置 · Windows 沙箱',
}

// Mirrors the invocation policy found in each loaded skill's frontmatter /
// registration. Model-only is the virtual dshmarket skill; everything else is
// either user-only (pstack manual skills) or available to both surfaces.
const MODEL_ONLY = new Set(['dsh-market-install-card'])
const USER_ONLY = new Set([
  'architect', 'arena', 'automate-me', 'benchmark-checklist', 'blast-radius', 'bro', 'correct',
  'create-formal-verification-skill', 'create-verification-skill', 'figure-it-out', 'how',
  'in-your-own-words', 'interrogate', 'ketchup', 'ketchup-video', 'maintain-formal-verification-skill',
  'maintain-verification-skill', 'make-bot-ui', 'no-comments', 'no-prose', 'poteto-help', 'poteto-mode',
  'principle-attack-the-premise', 'principle-boundary-discipline', 'principle-build-the-lever',
  'principle-encode-lessons-in-structure', 'principle-exhaust-the-design-space', 'principle-experience-first',
  'principle-explain-the-number', 'principle-fix-root-causes', 'principle-foundational-thinking',
  'principle-guard-the-context-window', 'principle-laziness-protocol', 'principle-make-operations-idempotent',
  'principle-migrate-callers-then-delete-legacy-apis', 'principle-minimize-reader-load',
  'principle-model-the-domain', 'principle-never-block-on-the-human', 'principle-outcome-oriented-execution',
  'principle-prove-it-works', 'principle-redesign-from-first-principles',
  'principle-separate-before-serializing-shared-state', 'principle-sequence-verifiable-units',
  'principle-subtract-before-you-add', 'principle-test-behavior-not-implementation',
  'principle-type-system-discipline', 'recall', 'reflect', 'reframe', 'setup-project-docs', 'sharpen',
  'show-me-your-work', 'statechart', 'swarm', 'tdd', 'teach', 'technical-writing',
  'typescript-best-practices', 'unslop', 'why',
])

const FRAGMENTS = ['pstack-a.json', 'pstack-b.json', 'pstack-extra.json', 'superpowers.json', 'brooks-local.json', 'builtin-market.json']
const fragments = await Promise.all(FRAGMENTS.map((file) => readJson(`data/fragments/${file}`)))
const entries = fragments.flatMap((fragment) => fragment.skills || [])

if (entries.length === 0) throw new Error('No skills were read from fragments')

const originFor = (name) => {
  if (Object.hasOwn(BUILTIN, name)) return BUILTIN[name]
  if (name === 'dsh-market-install-card') return ORIGINS.market
  if (['mail-digest', 'make-skill', 'secret-vault', 'server-security-check'].includes(name)) return ORIGINS.local
  if (['brainstorming', 'diagnosing-superpowers', 'dispatching-parallel-agents', 'executing-plans', 'finishing-a-development-branch', 'receiving-code-review', 'requesting-code-review', 'subagent-driven-development', 'systematic-debugging', 'test-driven-development', 'using-git-worktrees', 'using-superpowers', 'verification-before-completion', 'writing-plans', 'writing-skills'].includes(name)) return ORIGINS.superpowers
  if (name.startsWith('brooks-')) return ORIGINS.brooks
  if (['docs-drift', 'setup-project-docs'].includes(name)) return ORIGINS.pstackAuthored
  if (['control-cli', 'control-ui', 'deslop', 'domain-modeling', 'writing-for-agents'].includes(name)) return ORIGINS.pstackVendored
  return ORIGINS.pstackCore
}

const sourceFor = (name) => {
  if (Object.hasOwn(BUILTIN, name)) return 'builtin'
  if (name === 'dsh-market-install-card') return 'dshmarket'
  if (['mail-digest', 'make-skill', 'secret-vault', 'server-security-check'].includes(name)) return 'local'
  if (['brainstorming', 'diagnosing-superpowers', 'dispatching-parallel-agents', 'executing-plans', 'finishing-a-development-branch', 'receiving-code-review', 'requesting-code-review', 'subagent-driven-development', 'systematic-debugging', 'test-driven-development', 'using-git-worktrees', 'using-superpowers', 'verification-before-completion', 'writing-plans', 'writing-skills'].includes(name)) return 'superpowers'
  if (name.startsWith('brooks-')) return 'brooks-lint'
  return 'pstack'
}

const modeFor = (name) => MODEL_ONLY.has(name) ? 'auto' : USER_ONLY.has(name) ? 'manual' : 'both'
const order = new Map(SOURCES.map((source, index) => [source.id, index]))
const skills = entries.map((entry) => {
  const source = sourceFor(entry.name)
  const mode = modeFor(entry.name)
  return {
    name: entry.name,
    title: entry.title,
    source,
    origin: originFor(entry.name),
    summary: entry.summary,
    keywords: entry.keywords,
    mode,
    command: mode === 'auto' ? null : `/${entry.name}`,
    sections: {
      what: entry.sections.what,
      how: entry.sections.how,
      design: entry.sections.design,
      why: entry.sections.why,
    },
  }
}).sort((left, right) => order.get(left.source) - order.get(right.source) || left.name.localeCompare(right.name, 'en'))

const guide = {
  schemaVersion: 1,
  generatedAt: '2026-12-31',
  capturedWith: 'DeepSeek Harness 0.4.0-rc.2 · desktop profile',
  readOnly: true,
  sources: SOURCES,
  skills,
}

await mkdir(resolve(root, 'data'), { recursive: true })
await writeFile(resolve(root, 'data/skills.json'), `${JSON.stringify(guide, null, 2)}\n`, 'utf8')
console.log(`assembled ${skills.length} skills from ${SOURCES.length} sources → data/skills.json`)
for (const source of SOURCES) console.log(`  ${source.id}: ${skills.filter((skill) => skill.source === source.id).length}`)
