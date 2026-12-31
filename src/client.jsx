/*
 * Skill Workbench v3 — browser half.
 *
 * One unified UI over the two vendored Host APIs:
 *   Tab 1 管理 — every locally loaded skill, grouped by source, with
 *              enable/disable on rows and in the detail header; the detail
 *              page is the original four-part Chinese guide (data/skills.json)
 *              plus repo links or the skill file path.
 *   Tab 2 发现 — install skills from ClawHub, skills.sh, and GitHub.
 *   Tab 3 回收站 — unified trash across all writable sources: restore or
 *              permanently delete.
 *
 * Transformed by scripts/build-client.mjs into DSH's lazy module factory.
 * Uses only the host-provided React and DSH theme tokens; no Harness Client
 * package is imported.
 */
const React = require('react')
const { useCallback, useEffect, useMemo, useRef, useState } = React
const h = React.createElement
const Fragment = React.Fragment

const PANEL_ID = 'skill-guide'
const MAIN_SLOT = 'main'
const SIDEBAR_SLOT = 'sidebar.panellist'
const DATA_ROUTE = '/skill-guide/data.json'
const MANAGER = '/api/michengai/dsh-skills-manager'
const NS = 'skillGuide'

const MESSAGES = {
  zh: {
    panelTitle: '技能工作台',
    workbenchSubtitle: '管理 · 发现 · 回收站',
    workbenchTabs: '技能工作台视图',
    tabManage: '技能管理',
    tabDiscover: '技能库',
    tabTrash: '回收站',
    statSkills: '个技能',
    statSources: '个来源',
    statToggleable: '个可启停',
    manageTitle: '技能管理',
    manageLede: '本机全部已加载的技能，按来源分组。卡片上直接启停，点开卡片阅读四段中文讲解并跳转源仓库。',
    searchLabel: '搜索技能',
    searchPlaceholder: '搜索技能名、描述或关键词…',
    searchClear: '清空搜索',
    filterLabel: '来源',
    filterAll: '全部',
    groupRegistry: '插件与内置',
    groupGlobal: '全局技能',
    groupProject: '项目技能',
    groupPreset: '预设技能',
    groupExternal: '外部 Agent',
    groupCustom: '自定义目录',
    groupRegistryHint: '随插件或运行时注册，无独立技能根目录；启停记录在切换存储中',
    groupGlobalHint: '本机所有项目共享的技能目录',
    groupProjectHint: '作用于对应工作区项目的技能目录',
    groupPresetHint: 'Agent 预设携带的专属技能目录',
    groupExternalHint: '其他 Agent 工具的技能目录（只同步启停，不改动第三方文件）',
    groupCustomHint: '自定义来源目录',
    resultsAll: '共 {count} 个技能',
    resultsFound: '找到 {count} 个技能',
    queryEcho: '“{query}”',
    reset: '清除筛选',
    groupCount: '{count} 项',
    open: '查看讲解',
    openTitle: '打开 {name} 的详情',
    invokeModel: '模型可调用',
    invokeManual: '仅手动',
    invokeNone: '不可调用',
    statusInvalid: '诊断异常',
    statusShadowed: '被覆盖',
    toggleOn: '已启用（点击禁用模型调用）',
    toggleOff: '已禁用（点击启用）',
    toggleBusy: '正在切换…',
    deleteLabel: '删除',
    deleteConfirmTitle: '删除技能「{name}」？',
    deleteConfirmBody: '技能文件将移入回收站，可随时恢复；确认后立即生效。',
    deleteConfirmAction: '移入回收站',
    deleteNotAvailable: '随插件或运行时提供的技能没有独立文件，不能在此删除；可用启停控制模型是否调用。',
    back: '返回技能列表',
    chapterWhat: '是干嘛的',
    chapterHow: '怎么用',
    chapterDesign: '怎么设计的',
    chapterWhy: '为什么这么设计',
    guideMissing: '该技能暂无中文导览。以下是其原始说明与正文。',
    guideSource: '来源',
    guideInvoke: '调用方式',
    repoLink: '源仓库',
    pathLabel: '技能文件',
    copyPath: '复制路径',
    copied: '已复制',
    rawFile: '原始 SKILL.md',
    rawFileHint: '以下为技能文件的当前内容，仅供阅读；修改请使用创建来源的正规流程。',
    browseAgain: '继续浏览技能列表',
    loadingSkills: '正在读取本机技能清单…',
    errorTitle: '技能数据暂时没有送达',
    errorBody: '请确认「技能工作台」插件已启用，然后重新读取。',
    retry: '重新读取',
    discoverTitle: '技能库',
    discoverLede: '从社区来源发现并安装技能：ClawHub 热门榜单与搜索、GitHub 仓库订阅。',
    sourceClawhub: 'ClawHub',
    sourceGithub: 'GitHub',
    discoverSearchLabel: '搜索技能库',
    discoverSearchPlaceholder: '输入关键词搜索…',
    clawhubTop: '热门榜单',
    clawhubSearch: '搜索 ClawHub',
    installs: '安装量',
    downloads: '下载量',
    stars: '星标',
    installLabel: '安装',
    installTo: '安装位置',
    installConfirm: '安装',
    installSuccess: '已安装 {name}',
    installFailed: '安装失败：{error}',
    destinationUnavailable: '该位置当前不可用',
    githubAddTitle: '订阅 GitHub 仓库',
    githubUrlLabel: '仓库地址',
    githubUrlPlaceholder: 'owner/repo 或完整的 Git URL',
    githubRefLabel: '分支 / 标签（可选）',
    githubDirLabel: '子目录（可选）',
    githubAdd: '添加并扫描',
    githubAddSuccess: '仓库已添加，正在扫描技能…',
    githubRepos: '已订阅仓库',
    githubRefresh: '刷新',
    githubRemove: '退订',
    githubRemoveConfirm: '退订仓库「{name}」？已安装的技能副本不受影响。',
    githubSkills: '仓库内技能',
    githubEmpty: '还没有订阅仓库。粘贴 owner/repo 或完整 Git URL 开始。',
    discoverEmpty: '没有找到相符的技能。',
    discoverError: '来源暂时不可用：{error}',
    trashTitle: '回收站',
    trashLede: '所有来源删除的技能都会先进入这里；确认不再需要后再彻底删除。',
    trashEmpty: '回收站是空的。',
    trashRestore: '恢复',
    trashPurge: '彻底删除',
    trashPurgeConfirmTitle: '彻底删除「{name}」？',
    trashPurgeConfirmBody: '此操作不可撤销，技能文件与备份将一并清除。',
    trashPurgeConfirmAction: '永久删除',
    trashDeletedAt: '删除于 {time}',
    trashFrom: '来源：{root}',
    trashCount: '{count} 项',
    restoreSuccess: '已恢复 {name}',
    purgeSuccess: '已彻底删除 {name}',
    actionFailed: '操作失败：{error}',
    footerNote: '管理能力复用本机技能管理的既有约定与存储；中文讲解整理自各技能的 SKILL.md 与所属插件说明，快照日期 2026-12-31。',
  },
  en: {
    panelTitle: 'Skill workbench',
    workbenchSubtitle: 'Manage · Discover · Trash',
    workbenchTabs: 'Skill workbench views',
    tabManage: 'Manage',
    tabDiscover: 'Discover',
    tabTrash: 'Trash',
    statSkills: 'skills',
    statSources: 'sources',
    statToggleable: 'toggleable',
    manageTitle: 'Skill management',
    manageLede: 'Every locally loaded skill, grouped by source. Toggle on the card; open a card for the four-part Chinese guide and its source repository.',
    searchLabel: 'Search skills',
    searchPlaceholder: 'Search by name, description, or keyword…',
    searchClear: 'Clear search',
    filterLabel: 'Source',
    filterAll: 'All',
    groupRegistry: 'Plugins & built-in',
    groupGlobal: 'Global skills',
    groupProject: 'Project skills',
    groupPreset: 'Preset skills',
    groupExternal: 'External agents',
    groupCustom: 'Custom directories',
    groupRegistryHint: 'Registered by plugins or the runtime, with no standalone skill root; toggles live in switch storage',
    groupGlobalHint: 'Skill directories shared by every project on this machine',
    groupProjectHint: 'Skill directories scoped to their workspace project',
    groupPresetHint: 'Skill directories carried by agent presets',
    groupExternalHint: 'Other agent tools’ skill directories (toggles sync only; third-party files untouched)',
    groupCustomHint: 'Custom source directories',
    resultsAll: '{count} skills',
    resultsFound: '{count} matching skills',
    queryEcho: '“{query}”',
    reset: 'Clear filters',
    groupCount: '{count}',
    open: 'Read guide',
    openTitle: 'Open details for {name}',
    invokeModel: 'Model-invocable',
    invokeManual: 'Manual only',
    invokeNone: 'Not invocable',
    statusInvalid: 'Invalid',
    statusShadowed: 'Shadowed',
    toggleOn: 'Enabled (click to disable model invocation)',
    toggleOff: 'Disabled (click to enable)',
    toggleBusy: 'Switching…',
    deleteLabel: 'Delete',
    deleteConfirmTitle: 'Delete skill “{name}”?',
    deleteConfirmBody: 'The skill files move to the trash and can be restored any time; the change applies immediately.',
    deleteConfirmAction: 'Move to trash',
    deleteNotAvailable: 'Plugin- or runtime-provided skills have no standalone files and cannot be deleted here; use the toggle to control model invocation.',
    back: 'Back to skills',
    chapterWhat: '是干嘛的',
    chapterHow: '怎么用',
    chapterDesign: '怎么设计的',
    chapterWhy: '为什么这么设计',
    guideMissing: 'No Chinese guide for this skill yet. Its original description and body are shown below.',
    guideSource: 'Source',
    guideInvoke: 'Invocation',
    repoLink: 'Source repository',
    pathLabel: 'Skill file',
    copyPath: 'Copy path',
    copied: 'Copied',
    rawFile: 'Original SKILL.md',
    rawFileHint: 'The current content of the skill file, for reading only; edit through the flow that created it.',
    browseAgain: 'Browse skills',
    loadingSkills: 'Reading the local skill inventory…',
    errorTitle: 'Skill data has not arrived',
    errorBody: 'Make sure the Skill workbench plugin is enabled, then read again.',
    retry: 'Read again',
    discoverTitle: 'Discover skills',
    discoverLede: 'Find and install skills from community sources: the ClawHub chart and search, and GitHub repository subscriptions.',
    sourceClawhub: 'ClawHub',
    sourceGithub: 'GitHub',
    discoverSearchLabel: 'Search skill catalogs',
    discoverSearchPlaceholder: 'Type a keyword to search…',
    clawhubTop: 'Top charts',
    clawhubSearch: 'Search ClawHub',
    installs: 'installs',
    downloads: 'downloads',
    stars: 'stars',
    installLabel: 'Install',
    installTo: 'Install to',
    installConfirm: 'Install',
    installSuccess: 'Installed {name}',
    installFailed: 'Install failed: {error}',
    destinationUnavailable: 'This destination is currently unavailable',
    githubAddTitle: 'Subscribe to a GitHub repository',
    githubUrlLabel: 'Repository URL',
    githubUrlPlaceholder: 'owner/repo or a full Git URL',
    githubRefLabel: 'Branch / tag (optional)',
    githubDirLabel: 'Subdirectory (optional)',
    githubAdd: 'Add and scan',
    githubAddSuccess: 'Repository added; scanning skills…',
    githubRepos: 'Subscribed repositories',
    githubRefresh: 'Refresh',
    githubRemove: 'Unsubscribe',
    githubRemoveConfirm: 'Unsubscribe “{name}”? Installed copies are not affected.',
    githubSkills: 'Skills in this repository',
    githubEmpty: 'No repositories yet. Paste owner/repo or a full Git URL to start.',
    discoverEmpty: 'No matching skills.',
    discoverError: 'Source temporarily unavailable: {error}',
    trashTitle: 'Trash',
    trashLede: 'Skills deleted from every source land here first; purge only when you are sure.',
    trashEmpty: 'The trash is empty.',
    trashRestore: 'Restore',
    trashPurge: 'Delete forever',
    trashPurgeConfirmTitle: 'Delete “{name}” forever?',
    trashPurgeConfirmBody: 'This cannot be undone; the skill files and backups are removed together.',
    trashPurgeConfirmAction: 'Delete forever',
    trashDeletedAt: 'Deleted {time}',
    trashFrom: 'From: {root}',
    trashCount: '{count} items',
    restoreSuccess: 'Restored {name}',
    purgeSuccess: 'Deleted {name} forever',
    actionFailed: 'Operation failed: {error}',
    footerNote: 'Management reuses the existing local skill conventions and storage; the Chinese guides are compiled from each skill’s SKILL.md and its plugin documentation, snapshot 2026-12-31.',
  },
}

const GROUPS = [
  { id: 'global', label: 'groupGlobal', hint: 'groupGlobalHint', tone: 'ink' },
  { id: 'project', label: 'groupProject', hint: 'groupProjectHint', tone: 'blue' },
  { id: 'preset', label: 'groupPreset', hint: 'groupPresetHint', tone: 'violet' },
  { id: 'registry', label: 'groupRegistry', hint: 'groupRegistryHint', tone: 'amber' },
  { id: 'external', label: 'groupExternal', hint: 'groupExternalHint', tone: 'green' },
  { id: 'custom', label: 'groupCustom', hint: 'groupCustomHint', tone: 'rose' },
]
const GROUP_TONES = new Set(GROUPS.map((group) => group.tone))
const toneOf = (tone) => (GROUP_TONES.has(tone) ? tone : 'blue')
const groupMeta = (id) => GROUPS.find((group) => group.id === id) || GROUPS[0]

const SOURCE_LINKS = {
  pstack: { label: 'GitHub · dsh-pstack', url: 'https://github.com/l246804/dsh-pstack' },
  superpowers: { label: 'GitHub · dsh-superpower', url: 'https://github.com/Wenaixi/dsh-superpower' },
  'brooks-lint': { label: 'GitHub · brooks-lint', url: 'https://github.com/hyhmrright/brooks-lint' },
  builtin: { label: 'GitHub · deepseek-harness', url: 'https://github.com/deepseek-ai/deepseek-harness' },
  dshmarket: { label: 'npm · dshmarket', url: 'https://www.npmjs.com/package/dshmarket' },
}

const CHAPTERS = [
  { key: 'what', number: '01', label: 'chapterWhat' },
  { key: 'how', number: '02', label: 'chapterHow' },
  { key: 'design', number: '03', label: 'chapterDesign' },
  { key: 'why', number: '04', label: 'chapterWhy' },
]

function tr(t, key, params) {
  let value
  try {
    value = typeof t === 'function' ? t(key, params) : undefined
  } catch {
    value = undefined
  }
  if (typeof value !== 'string') value = MESSAGES.zh[key] || key
  if (!params) return value
  return value.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
}

function normalize(value) {
  return String(value == null ? '' : value).toLocaleLowerCase('zh-CN')
}

function apiUrl(path) {
  if (path.startsWith('/')) {
    try { return new URL(path.slice(1), document.baseURI).href } catch { return path }
  }
  return path
}

async function apiJson(path, options = {}) {
  const headers = { ...(options.headers || {}) }
  if (options.body !== undefined) headers['content-type'] = 'application/json'
  if (path.includes('dsh-skills-manager')) headers['x-dsh-skills-manager'] = '1'
  const response = await fetch(apiUrl(path), {
    method: options.method || 'GET',
    credentials: 'same-origin',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  })
  const text = await response.text()
  let payload
  try { payload = text ? JSON.parse(text) : null } catch { payload = null }
  if (payload && typeof payload === 'object' && payload.ok === false) {
    const inner = payload.error && typeof payload.error === 'object' ? payload.error : payload
    const error = new Error(inner.message || inner.error || inner.code || `HTTP ${response.status}`)
    error.code = inner.code
    throw error
  }
  if (!response.ok) {
    throw new Error((payload && (payload.error || payload.message)) || `HTTP ${response.status}`)
  }
  if (payload && typeof payload === 'object' && 'ok' in payload && 'data' in payload) return payload.data
  return payload
}

function errorMessage(error) {
  return String((error && error.message) || error || 'unknown error')
}

function searchIndex(entry) {
  return normalize([entry.name, entry.title, entry.description, entry.rootLabel, (entry.keywords || []).join(' ')].join(' '))
}

function classifyRoot(root) {
  const key = String(root.key || '')
  if (/office/i.test(key)) return 'registry'
  if (key === 'dsh' || key === 'agents') return 'global'
  if (root.scope === 'project' || root.projectRoot) return 'project'
  if (root.kind === 'preset' || root.scope === 'preset' || /^preset-/.test(key)) return 'preset'
  if (root.custom) return 'custom'
  return 'external'
}

function explorerGroup(key) {
  if (key === 'bundled' || key === 'runtime') return 'registry'
  if (key === 'user-dsh' || key === 'user-agents') return 'global'
  if (key === 'custom') return 'custom'
  if (/^project/.test(key)) return 'project'
  return 'external'
}

function buildSkills(data) {
  const entries = []
  const taken = new Set()
  for (const root of (data.manager && data.manager.roots) || []) {
    for (const skill of root.skills || []) {
      taken.add(skill.name)
      const invalid = skill.invocationPolicyValid === false || skill.loadable === false
      entries.push({
        name: skill.name,
        group: classifyRoot(root),
        rootKey: root.key,
        rootLabel: root.label || root.key,
        workspace: root.projectRoot || (root.scope === 'project' ? root.key : undefined),
        description: skill.customNote || skill.description || '',
        path: typeof skill.path === 'string' && skill.path ? skill.path : undefined,
        mutable: root.mutable === true,
        canDelete: root.mutable === true && typeof skill.path === 'string' && !!skill.path,
        canToggle: root.toggleable !== false && !invalid,
        toggleKind: 'manager',
        enabled: skill.enabled === true,
        modelInvocable: skill.modelInvocable !== false,
        userInvocable: skill.userInvocable !== false,
        valid: !invalid,
        shadowed: Boolean(skill.shadowedBy),
        provenance: skill.provenance || null,
        via: 'manager',
      })
    }
  }
  for (const group of (data.explorer && data.explorer.groups) || []) {
    for (const skill of group.skills || []) {
      if (taken.has(skill.name)) continue
      taken.add(skill.name)
      const virtual = skill.fileState === 'virtual' || typeof skill.path !== 'string' || !skill.path
      const providerRow = skill.fileState === 'provider'
      entries.push({
        name: skill.name,
        group: explorerGroup(group.key),
        rootKey: group.key,
        rootLabel: group.title || group.key,
        description: skill.description || skill.whenToUse || '',
        path: virtual ? undefined : skill.path,
        mutable: false,
        canDelete: false,
        canToggle: providerRow,
        toggleKind: providerRow ? 'provider' : 'none',
        enabled: skill.modelInvocable !== false,
        modelInvocable: skill.modelInvocable !== false,
        userInvocable: skill.userInvocable !== false,
        valid: true,
        shadowed: false,
        provider: skill.provider,
        provenance: null,
        via: 'explorer',
      })
    }
  }
  const guideBySource = {}
  for (const guide of (data.guide && data.guide.skills) || []) guideBySource[guide.name] = guide
  for (const entry of entries) {
    const guide = guideBySource[entry.name]
    entry.guide = guide || null
    entry.title = guide ? guide.title : entry.name
    entry.summary = guide ? guide.summary : entry.description
    entry.keywords = guide ? guide.keywords : []
    entry.repo = (entry.provenance && typeof entry.provenance.repo === 'string' && /^https?:\/\//.test(entry.provenance.repo))
      ? { label: entry.provenance.repo.replace(/^https?:\/\//, '').replace(/\/$/, ''), url: entry.provenance.repo }
      : guide ? (SOURCE_LINKS[guide.source] || null) : null
  }
  entries.sort((left, right) => left.name.localeCompare(right.name, 'en'))
  return entries
}

function invocationTag(t, entry) {
  if (!entry.valid) return tr(t, 'statusInvalid')
  if (entry.shadowed) return tr(t, 'statusShadowed')
  if (entry.modelInvocable && entry.userInvocable !== false) return tr(t, 'invokeModel')
  if (!entry.modelInvocable && entry.userInvocable !== false) return tr(t, 'invokeManual')
  return tr(t, 'invokeNone')
}

async function toggleEntry(entry) {
  if (entry.toggleKind === 'manager') {
    return apiJson(`${MANAGER}/${entry.enabled ? 'disable' : 'enable'}`, { method: 'POST', body: { root: entry.rootKey, name: entry.name } })
  }
  if (entry.toggleKind === 'provider') {
    return apiJson('api/dsh-skill-explorer/set-provider-enabled', { method: 'POST', body: { name: entry.name, provider: entry.provider, enabled: !entry.enabled } })
  }
  if (entry.toggleKind === 'file') {
    return apiJson('api/dsh-skill-explorer/set-enabled', { method: 'POST', body: { name: entry.name, path: entry.path, enabled: !entry.enabled } })
  }
  throw new Error('this skill cannot be toggled')
}

function useWorkbenchData() {
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState(null)
  const [data, setData] = useState(null)
  const reload = useCallback(async () => {
    setStatus('loading')
    setError(null)
    try {
      const [guide, explorer, manager] = await Promise.all([
        apiJson(DATA_ROUTE),
        apiJson('api/dsh-skill-explorer/list').catch(() => null),
        apiJson(`${MANAGER}/state`).catch(() => null),
      ])
      if (!guide || (!explorer && !manager)) throw new Error('no skill source answered')
      setData({ guide, explorer, manager })
      setStatus('ready')
    } catch (caught) {
      setError(caught)
      setStatus('error')
    }
  }, [])
  useEffect(() => { reload() }, [reload])
  return { status, error, data, reload }
}

function ArrowLeftIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M19 12H5.5M11 6.5 5.5 12 11 17.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function ArrowRightIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M5 12h13.5M13 6.5 18.5 12 13 17.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function SearchIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.7" /><path d="m15.6 15.6 4.1 4.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
}

function XIcon({ size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="m6.5 6.5 11 11m0-11-11 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
}

function RefreshIcon({ size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M19 8.5V4.8m0 3.7h-3.7M5 15.5v3.7m0-3.7h3.7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /><path d="M18.2 8.7A7.3 7.3 0 0 0 5.4 8.5M5.8 15.3a7.3 7.3 0 0 0 12.8.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
}

function TrashIcon({ size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4.6 8.6h14.8l1 11H3.6l1-11Z" /><path d="M8.3 9V7.4a3.7 3.7 0 0 1 7.4 0V9M8.4 12.6v1.2M15.6 12.6v1.2" /></svg>
}

function BookIcon({ size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M4 5.4c2.8-.65 5.5-.3 8 1.2 2.5-1.5 5.2-1.85 8-1.2v12.2c-2.8-.65-5.5-.3-8 1.2-2.5-1.5-5.2-1.85-8-1.2V5.4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /><path d="M12 6.6v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><path d="M7 9.4h2.2M14.8 9.4H17M7 12.2h2.2M14.8 12.2H17" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
}

function CloudIcon({ size = 16 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M7.2 18.5a4.4 4.4 0 0 1-.6-8.76 5.6 5.6 0 0 1 10.86 1.4 3.7 3.7 0 0 1-.5 7.36H7.2Z" /><path d="M12 10.6v6.2M9.4 13.2 12 10.6l2.6 2.6" /></svg>
}

function LinkIcon({ size = 15 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M13.8 6.2h4v4M17.5 6.5 11 13M9 7H6.8A2.8 2.8 0 0 0 4 9.8v7.4A2.8 2.8 0 0 0 6.8 20h7.4a2.8 2.8 0 0 0 2.8-2.8V15" /></svg>
}

function FolderIcon({ size = 15 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6.8A1.8 1.8 0 0 1 5.8 5h4.1l2 2.4h6.3A1.8 1.8 0 0 1 20 9.2v8A1.8 1.8 0 0 1 18.2 19H5.8A1.8 1.8 0 0 1 4 17.2V6.8Z" /></svg>
}

function SidebarGuideIcon({ size = 16, active = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M3.8 6.1c2.7-.65 5.4-.25 8.2 1.35 2.8-1.6 5.5-2 8.2-1.35v11.65c-2.7-.65-5.4-.25-8.2 1.35-2.8-1.6-5.5-2-8.2-1.35V6.1Z" stroke="currentColor" strokeWidth={active ? 1.9 : 1.65} strokeLinejoin="round" strokeLinecap="round" />
      <path d="M12 7.5v11.2" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
      <path d="M6.35 9.65h2.35M6.35 12.55h2.35M15.3 9.65h2.35M15.3 12.55h2.35" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function ChapterIcon({ kind, size = 19 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', focusable: 'false', stroke: 'currentColor', strokeWidth: '1.65', strokeLinecap: 'round', strokeLinejoin: 'round' }
  if (kind === 'how') return <svg {...common}><rect x="3.2" y="4.5" width="17.6" height="15" rx="3" /><path d="m7.3 9.3 2.9 2.7-2.9 2.7M12.6 14.9h4" /></svg>
  if (kind === 'design') return <svg {...common}><path d="m12 3.4 8.5 4.4L12 12.2 3.5 7.8 12 3.4Z" /><path d="m3.8 12 8.2 4.2 8.2-4.2M3.8 16l8.2 4.2 8.2-4.2" /></svg>
  if (kind === 'why') return <svg {...common}><path d="M12 4v16M7 20h10M5.5 7.5h13M5.5 7.5 2.8 13.6h5.4L5.5 7.5ZM18.5 7.5l-2.7 6.1h5.4l-2.7-6.1Z" /></svg>
  return <svg {...common}><circle cx="12" cy="12" r="8.4" /><path d="m15.7 8.3-2.1 5.3-5.3 2.1 2.1-5.3 5.3-2.1Z" /></svg>
}

function Toggle({ on, busy, label, onClick, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={`dsw-switch${on ? ' is-on' : ''}${busy ? ' is-busy' : ''}`}
      disabled={disabled || busy}
      onClick={onClick}
    >
      <span className="dsw-switch-thumb" aria-hidden="true" />
    </button>
  )
}

function Modal({ title, children, footer, onClose, closeLabel }) {
  const panelRef = useRef(null)
  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') { event.preventDefault(); onClose() } }
    window.addEventListener('keydown', onKeyDown)
    const first = panelRef.current && panelRef.current.querySelector('button')
    if (first && typeof first.focus === 'function') first.focus()
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  return (
    <div className="dsw-modal-mask" onClick={onClose}>
      <div className="dsw-modal" role="dialog" aria-modal="true" aria-label={title} ref={panelRef} onClick={(event) => event.stopPropagation()}>
        <div className="dsw-modal-head">
          <h2>{title}</h2>
          <button type="button" className="dsw-icon-btn" aria-label={closeLabel || 'close'} onClick={onClose}><XIcon size={16} /></button>
        </div>
        <div className="dsw-modal-body">{children}</div>
        {footer && <div className="dsw-modal-actions">{footer}</div>}
      </div>
    </div>
  )
}

function Spinner() {
  return <span className="dsw-spinner" aria-hidden="true" />
}

function NoticeState({ icon, title, body, actionLabel, onAction, tone }) {
  return (
    <div className={`dsw-state${tone ? ` dsw-state-${tone}` : ''}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="dsw-state-icon">{icon}</span>
      <h2>{title}</h2>
      {body && <p>{body}</p>}
      {actionLabel && onAction && (
        <button type="button" className="dsw-btn dsw-btn-secondary" onClick={onAction}><RefreshIcon size={15} />{actionLabel}</button>
      )}
    </div>
  )
}

const CSS = `
.dsw-shell {
  --dsw-shell-gutter: clamp(20px, 3.6vw, 48px);
  --dsw-shell-max: 1160px;
  display: flex; flex-direction: column; height: 100%; min-height: 0; overflow: hidden;
  color: var(--dsw-alias-label-primary); font-family: var(--dsw-font-family); font-size: 14px; line-height: 1.5;
  background: var(--dsw-alias-bg-base);
  -webkit-font-smoothing: antialiased;
}
.dsw-shell, .dsw-shell *, .dsw-shell *::before, .dsw-shell *::after { box-sizing: border-box; }
.dsw-shell button, .dsw-shell input { font-family: inherit; }
.dsw-shell ::selection { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 22%, transparent); }

/* Group tones: each maps to an existing light/dark semantic DSH token. */
.dsg-tone-blue { --dsg-accent: var(--dsw-alias-state-business-primary); }
.dsg-tone-violet { --dsg-accent: var(--dsw-alias-state-done-primary); }
.dsg-tone-green { --dsg-accent: var(--dsw-alias-state-success-primary); }
.dsg-tone-amber { --dsg-accent: var(--dsw-alias-state-warn-primary); }
.dsg-tone-ink { --dsg-accent: var(--dsw-alias-label-primary); }
.dsg-tone-rose { --dsg-accent: var(--dsw-alias-state-error-primary); }

.dsw-topbar { flex: none; position: relative; z-index: 30; border-bottom: 1px solid var(--dsw-alias-border-l2); background: color-mix(in srgb, var(--dsw-alias-bg-base) 90%, transparent); backdrop-filter: blur(18px) saturate(1.1); }
.dsw-topbar-inner { display: flex; align-items: center; gap: clamp(14px, 2.4vw, 28px); max-width: calc(var(--dsw-shell-max) + 2 * var(--dsw-shell-gutter)); min-height: 60px; margin: 0 auto; padding: 10px var(--dsw-shell-gutter); }
.dsw-brand { display: flex; align-items: center; gap: 10px; flex: none; margin-right: auto; min-width: 0; }
.dsw-brand-mark { display: grid; place-items: center; flex: none; width: 33px; height: 33px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); color: var(--dsw-alias-label-primary); background: linear-gradient(145deg, color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, var(--dsw-alias-bg-layer-1)), color-mix(in srgb, var(--dsw-alias-state-done-primary) 10%, var(--dsw-alias-bg-layer-1))); }
.dsw-brand-copy { display: flex; flex-direction: column; min-width: 0; line-height: 1.15; }
.dsw-brand-copy strong { color: var(--dsw-alias-label-primary); font-size: 14.5px; font-weight: 680; letter-spacing: -.015em; white-space: nowrap; }
.dsw-brand-copy small { margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 10.5px; line-height: 1.3; font-weight: 500; letter-spacing: .055em; white-space: nowrap; }
.dsw-tabs { display: flex; align-items: center; gap: 3px; flex: none; padding: 4px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); }
.dsw-tab { appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; flex: none; height: 33px; padding: 0 13px; border: 0; border-radius: 999px; corner-shape: round; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1; font-weight: 600; letter-spacing: .01em; white-space: nowrap; cursor: pointer; transition: color 170ms ease, background-color 170ms ease, box-shadow 170ms ease; position: relative; }
.dsw-tab.is-active { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); box-shadow: 0 6px 15px -8px color-mix(in srgb, var(--dsw-alias-label-primary) 48%, transparent); }
.dsw-tab:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dsw-tab-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px; corner-shape: round; background: color-mix(in srgb, currentColor 18%, transparent); font-size: 10px; line-height: 1; font-weight: 700; font-variant-numeric: tabular-nums; }
.dsw-panels { position: relative; flex: 1; min-height: 0; }
.dsw-panel { height: 100%; min-height: 0; overflow-x: hidden; overflow-y: auto; scrollbar-gutter: stable; background:
  radial-gradient(880px 430px at 92% -8%, color-mix(in srgb, var(--dsw-alias-state-done-primary) 8%, transparent), transparent 68%),
  radial-gradient(820px 420px at 0% -2%, color-mix(in srgb, var(--dsw-alias-state-business-primary) 9%, transparent), transparent 68%);
  background-repeat: no-repeat; }
.dsw-panel[hidden] { display: none; }
.dsw-panel-inner { max-width: calc(var(--dsw-shell-max) + 2 * var(--dsw-shell-gutter)); margin: 0 auto; padding: clamp(22px, 3vw, 40px) var(--dsw-shell-gutter) 40px; }

.dsw-page-head { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 12px 20px; margin-bottom: 20px; }
.dsw-page-head h1 { margin: 0; color: var(--dsw-alias-label-primary); font-size: clamp(24px, 2.6vw, 32px); line-height: 1.25; font-weight: 720; letter-spacing: -.025em; }
.dsw-page-head p { max-width: 700px; margin: 8px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13.5px; line-height: 1.8; text-wrap: pretty; }
.dsw-head-stats { display: inline-flex; padding: 9px 4px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, transparent); }
.dsw-head-stat { display: flex; flex-direction: column; justify-content: center; min-width: 74px; padding: 1px 14px; }
.dsw-head-stat + .dsw-head-stat { border-left: 1px solid var(--dsw-alias-border-l1); }
.dsw-head-stat strong { color: var(--dsw-alias-label-primary); font-size: 19px; line-height: 1.2; font-weight: 680; font-variant-numeric: tabular-nums; }
.dsw-head-stat span { margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 10.5px; line-height: 1.3; white-space: nowrap; }

.dsw-toolbar { position: sticky; top: 0; z-index: 20; display: flex; flex-direction: column; gap: 11px; margin-bottom: 18px; padding: 13px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-xl); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 88%, transparent); box-shadow: 0 16px 38px -20px color-mix(in srgb, var(--dsw-alias-label-primary) 32%, transparent); backdrop-filter: blur(20px) saturate(1.15); }
.dsw-searchbox { display: flex; align-items: center; gap: 10px; height: 46px; padding: 0 12px 0 15px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: color-mix(in srgb, var(--dsw-alias-bg-base) 72%, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-label-secondary); transition: border-color 180ms ease, box-shadow 180ms ease; }
.dsw-searchbox:focus-within { border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 62%, var(--dsw-alias-border-l2)); box-shadow: 0 0 0 4px color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent); }
.dsw-searchbox input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; outline: none; background: transparent; color: var(--dsw-alias-label-primary); font-size: 14.5px; }
.dsw-searchbox input::placeholder { color: var(--dsw-alias-label-secondary); opacity: 1; }
.dsw-search-clear { display: grid; place-items: center; flex: none; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); color: var(--dsw-alias-label-secondary); cursor: pointer; }
.dsw-chips { display: flex; align-items: center; gap: 7px; min-width: 0; margin: -4px; padding: 4px; overflow-x: auto; scrollbar-width: none; }
.dsw-chips::-webkit-scrollbar { display: none; }
.dsw-chips .dsw-filter-label { display: inline-flex; align-items: center; gap: 6px; flex: none; padding: 0 6px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; font-weight: 600; letter-spacing: .05em; }
.dsw-chip { appearance: none; display: inline-flex; align-items: center; gap: 7px; flex: none; height: 30px; padding: 0 8px 0 11px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; corner-shape: round; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1; font-weight: 550; white-space: nowrap; cursor: pointer; transition: color 160ms ease, background-color 160ms ease, border-color 160ms ease; }
.dsw-chip-dot { display: inline-block; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--dsg-accent); }
.dsw-chip-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 17px; padding: 0 5px; border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); font-size: 10px; line-height: 1; font-weight: 650; font-variant-numeric: tabular-nums; }
.dsw-chip.is-active { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); }
.dsw-chip:focus-visible, .dsw-search-clear:focus-visible, .dsw-icon-btn:focus-visible, .dsw-btn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }

.dsw-results { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; margin: 0 3px 16px; }
.dsw-results p { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.dsw-query-echo { padding: 1px 8px; border-radius: var(--dsw-radius-sm); background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent); color: var(--dsw-alias-label-primary); font-size: 11.5px; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsw-reset-link { appearance: none; padding: 2px 4px; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 11.5px; cursor: pointer; text-decoration: underline dotted; text-underline-offset: 3px; }

.dsw-group { min-width: 0; margin-bottom: clamp(26px, 3vw, 40px); }
.dsw-group-head { display: flex; align-items: flex-start; gap: 12px; margin: 0 3px 14px; }
.dsw-group-icon { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: var(--dsw-radius-md); color: var(--dsg-accent); background: color-mix(in srgb, var(--dsg-accent) 11%, var(--dsw-alias-bg-layer-1)); border: 1px solid color-mix(in srgb, var(--dsg-accent) 23%, transparent); }
.dsw-group-title-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; }
.dsw-group-head h2 { margin: 0; color: var(--dsw-alias-label-primary); font-size: 18px; line-height: 1.4; font-weight: 660; letter-spacing: -.015em; }
.dsw-group-count { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); color: var(--dsw-alias-label-secondary); font-size: 10.5px; line-height: 1; font-weight: 600; }
.dsw-group-head p { max-width: 660px; margin: 3px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.65; }
.dsw-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 285px), 1fr)); gap: 12px; }

.dwm-card { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 172px; padding: 15px 16px 13px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-xl); background: var(--dsw-alias-bg-layer-1); box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent); transition: transform 200ms ease, border-color 200ms ease, box-shadow 200ms ease; }
.dwm-card::before { content: ''; position: absolute; top: -1px; left: 18px; right: 18px; height: 2px; border-radius: 0 0 999px 999px; background: linear-gradient(90deg, var(--dsg-accent), color-mix(in srgb, var(--dsg-accent) 18%, transparent)); opacity: .55; pointer-events: none; }
.dwm-card-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
.dsw-source-tag { display: inline-flex; align-items: center; gap: 6px; min-width: 0; height: 22px; padding: 0 8px; border: 1px solid color-mix(in srgb, var(--dsg-accent) 16%, transparent); border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsg-accent) 9%, transparent); color: var(--dsw-alias-label-secondary); font-size: 10.5px; line-height: 1; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dsw-mode { display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 7px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); color: var(--dsw-alias-label-secondary); font-size: 10px; line-height: 1; font-weight: 600; white-space: nowrap; }
.dwm-card-title { margin: 0; color: var(--dsw-alias-label-primary); font-size: 16.5px; line-height: 1.4; font-weight: 660; letter-spacing: -.015em; }
.dwm-card-link { appearance: none; margin: 0; padding: 0; border: 0; border-radius: var(--dsw-radius-sm); background: transparent; color: inherit; font: inherit; letter-spacing: inherit; text-align: left; cursor: pointer; }
.dwm-card-link::after { content: ''; position: absolute; inset: 0; z-index: 1; border-radius: var(--dsw-radius-xl); }
.dwm-card-link:focus-visible { outline: none; }
.dwm-card:focus-within, .dwm-card:has(.dwm-card-link:focus-visible) { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dwm-card-slug { margin-top: 3px; color: var(--dsw-alias-label-secondary); font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
.dwm-card-summary { flex: 1; margin: 9px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.75; text-wrap: pretty; }
.dwm-card-foot { display: flex; align-items: center; gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dwm-card-foot .dsw-switch { margin-left: auto; }
.dwm-card-foot .dsw-icon-btn { position: relative; z-index: 2; }
.dwm-card-meta { min-width: 0; flex: 1; display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); font-size: 10.5px; line-height: 1.4; }
.dwm-card-meta code { font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 150px; }

.dsw-switch { appearance: none; position: relative; display: inline-flex; flex: none; width: 34px; height: 20px; padding: 0; border: 0; border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsw-alias-label-primary) 22%, transparent); cursor: pointer; transition: background-color 180ms ease; z-index: 2; }
.dsw-switch-thumb { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; corner-shape: round; background: var(--dsw-alias-bg-layer-1); box-shadow: 0 1px 3px color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent); transition: transform 180ms ease, background-color 180ms ease; }
.dsw-switch.is-on { background: var(--dsw-alias-state-success-primary); }
.dsw-switch.is-on .dsw-switch-thumb { transform: translateX(14px); }
.dsw-switch.is-busy { opacity: .7; cursor: wait; }
.dsw-switch:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dsw-switch:disabled { cursor: not-allowed; opacity: .5; }

.dsw-icon-btn { appearance: none; display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; transition: color 160ms ease, border-color 160ms ease; }
.dsw-btn { appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 7px; flex: none; height: 36px; padding: 0 15px; border-radius: 999px; corner-shape: round; border: 1px solid var(--dsw-alias-border-l2); font-size: 12.5px; line-height: 1; font-weight: 600; white-space: nowrap; cursor: pointer; transition: background-color 170ms ease, border-color 170ms ease, color 170ms ease; }
.dsw-btn-primary { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); }
.dsw-btn-secondary { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
.dsw-btn-danger { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 55%, transparent); color: var(--dsw-alias-state-error-primary); background: transparent; }
.dsw-btn-sm { height: 30px; padding: 0 11px; font-size: 11.5px; }
.dsw-btn:disabled { opacity: .55; cursor: not-allowed; }

.dsw-state { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 300px; padding: 44px 24px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-panel); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 80%, transparent); text-align: center; }
.dsw-state-icon { display: grid; place-items: center; width: 58px; height: 58px; margin-bottom: 16px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 20%, transparent); border-radius: var(--dsw-radius-xl); color: var(--dsw-alias-state-business-primary); background: linear-gradient(145deg, color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, transparent), color-mix(in srgb, var(--dsw-alias-state-done-primary) 9%, transparent)); }
.dsw-state h2 { margin: 0; color: var(--dsw-alias-label-primary); font-size: 19px; line-height: 1.45; font-weight: 660; }
.dsw-state p { max-width: 460px; margin: 9px 0 20px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.8; }
.dsw-spinner { display: inline-block; flex: none; width: 15px; height: 15px; border: 2px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 22%, transparent); border-top-color: var(--dsw-alias-state-business-primary); border-radius: 50%; animation: dsw-spin 800ms linear infinite; }
.dsw-skeleton-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 285px), 1fr)); gap: 12px; }
.dsw-skeleton-card { display: block; height: 172px; border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-xl); background: linear-gradient(105deg, var(--dsw-alias-bg-layer-1) 30%, var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2)) 50%, var(--dsw-alias-bg-layer-1) 70%); background-size: 220% 100%; animation: dsw-shimmer 1500ms ease-in-out infinite; }

.dsw-modal-mask { position: fixed; inset: 0; z-index: 200; display: grid; place-items: center; padding: 20px; background: var(--dsw-alias-bg-mask-1); }
.dsw-modal { width: min(520px, 100%); max-height: min(640px, 100%); display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-xl); background: var(--dsw-alias-bg-layer-1); box-shadow: 0 30px 70px -30px color-mix(in srgb, var(--dsw-alias-label-primary) 45%, transparent); }
.dsw-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px 12px; }
.dsw-modal-head h2 { margin: 0; color: var(--dsw-alias-label-primary); font-size: 16px; line-height: 1.4; font-weight: 660; }
.dsw-modal-body { flex: 1; min-height: 0; overflow-y: auto; padding: 0 18px 16px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.8; }
.dsw-modal-actions { display: flex; align-items: center; justify-content: flex-end; gap: 9px; padding: 12px 18px 16px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dsw-field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; }
.dsw-field span { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 600; }
.dsw-field input { height: 38px; padding: 0 11px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: var(--dsw-specific-input-major, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-label-primary); font-size: 13px; outline: none; }
.dsw-field input:focus { border-color: var(--dsw-alias-state-business-primary); }
.dsw-dest-list { display: flex; flex-direction: column; gap: 8px; margin: 4px 0 0; }
.dsw-dest { display: flex; align-items: center; gap: 10px; width: 100%; padding: 11px 13px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); background: transparent; color: var(--dsw-alias-label-primary); cursor: pointer; text-align: left; transition: border-color 160ms ease, background-color 160ms ease; }
.dsw-dest:hover:not(:disabled) { border-color: var(--dsw-alias-state-business-primary); background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 6%, transparent); }
.dsw-dest:disabled { opacity: .5; cursor: not-allowed; }
.dsw-dest-main { display: flex; flex-direction: column; min-width: 0; gap: 2px; }
.dsw-dest-main strong { color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 620; }
.dsw-dest-main code { color: var(--dsw-alias-label-secondary); font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: 10.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 330px; }

.dsw-detail-top { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 16px; padding: 1px 4px; }
.dsw-back-btn { appearance: none; display: inline-flex; align-items: center; gap: 7px; flex: none; height: 36px; padding: 0 14px 0 11px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 72%, transparent); color: var(--dsw-alias-label-secondary); font-size: 12.5px; font-weight: 550; cursor: pointer; transition: color 170ms ease, background-color 170ms ease; }
.dsw-back-btn:hover { border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
.dsw-back-btn:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dsw-article { overflow: hidden; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-panel); background: var(--dsw-alias-bg-layer-1); box-shadow: 0 26px 64px -36px color-mix(in srgb, var(--dsg-accent) 38%, transparent), 0 2px 6px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); }
.dsw-article-head { position: relative; overflow: hidden; padding: clamp(24px, 3.6vw, 44px) clamp(22px, 4vw, 50px) clamp(22px, 3vw, 38px); border-bottom: 1px solid var(--dsw-alias-border-l1); background: linear-gradient(132deg, color-mix(in srgb, var(--dsg-accent) 11%, var(--dsw-alias-bg-layer-1)) 0%, var(--dsw-alias-bg-layer-1) 46%, color-mix(in srgb, var(--dsg-accent) 4%, var(--dsw-alias-bg-layer-1)) 100%); }
.dsw-article-head::before { content: ''; position: absolute; top: -120px; right: -60px; width: 280px; height: 280px; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--dsg-accent) 19%, transparent), transparent 68%); pointer-events: none; }
.dsw-article-head > * { position: relative; z-index: 1; }
.dsw-article-top { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 14px; margin-bottom: 18px; }
.dsw-article-origin { color: var(--dsw-alias-label-secondary); font-size: 11.5px; letter-spacing: .02em; }
.dsw-article-title { margin: 0; color: var(--dsw-alias-label-primary); font-size: clamp(26px, 3.4vw, 38px); line-height: 1.25; font-weight: 720; letter-spacing: -.028em; }
.dsw-article-slug { display: inline-block; margin-top: 11px; padding: 3px 9px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-sm); background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 58%, transparent); color: var(--dsw-alias-label-secondary); font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: 11.5px; overflow-wrap: anywhere; }
.dsw-article-lead { max-width: 730px; margin: 18px 0 0; color: var(--dsw-alias-label-primary); font-size: 15.5px; line-height: 1.9; text-wrap: pretty; }
.dsw-article-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 9px 12px; margin-top: 20px; }
.dsw-article-actions .dsw-switch-wrap { display: inline-flex; align-items: center; gap: 9px; padding: 7px 13px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 70%, transparent); }
.dsw-article-actions .dsw-switch-wrap span { color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 600; }
.dsw-link-btn { appearance: none; display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 13px; border: 1px solid color-mix(in srgb, var(--dsg-accent) 30%, transparent); border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsg-accent) 9%, transparent); color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 600; text-decoration: none; cursor: pointer; transition: border-color 160ms ease, background-color 160ms ease; }
.dsw-link-btn:hover { border-color: var(--dsg-accent); background: color-mix(in srgb, var(--dsg-accent) 14%, transparent); }
.dsw-path-line { display: inline-flex; align-items: center; gap: 8px; min-width: 0; max-width: 100%; padding: 6px 12px; border: 1px dashed var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); border-radius: var(--dsw-radius-md); color: var(--dsw-alias-label-secondary); }
.dsw-path-line code { min-width: 0; font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: 11px; overflow-wrap: anywhere; }
.dsw-path-line button { flex: none; }
.dsw-meta-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 1px; margin-top: 22px; overflow: hidden; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-lg); background: var(--dsw-alias-border-l1); }
.dsw-meta-item { display: flex; flex-direction: column; gap: 3px; min-width: 0; padding: 11px 14px; background: var(--dsw-alias-bg-layer-1); }
.dsw-meta-item span { color: var(--dsw-alias-label-secondary); font-size: 10.5px; font-weight: 650; letter-spacing: .06em; }
.dsw-meta-item strong { color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 1.6; font-weight: 520; text-wrap: pretty; }
.dsw-chapters { padding: clamp(6px, 1.2vw, 14px) clamp(20px, 4vw, 50px) clamp(6px, 1.2vw, 16px); }
.dsw-chapter { display: grid; grid-template-columns: 42px minmax(0, 1fr); gap: clamp(12px, 1.8vw, 20px); padding: clamp(20px, 2.6vw, 30px) 0; }
.dsw-chapter + .dsw-chapter { border-top: 1px solid var(--dsw-alias-border-l1); }
.dsw-chapter-num { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 38px; height: 38px; border: 1px solid color-mix(in srgb, var(--dsg-accent) 21%, transparent); border-radius: var(--dsw-radius-md); background: color-mix(in srgb, var(--dsg-accent) 10%, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-label-primary); font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: 11px; font-weight: 700; }
.dsw-chapter-head { display: flex; align-items: center; gap: 8px; margin-bottom: 9px; }
.dsw-chapter-head svg { color: var(--dsg-accent); }
.dsw-chapter h3 { margin: 0; color: var(--dsw-alias-label-primary); font-size: 17.5px; line-height: 1.45; font-weight: 660; }
.dsw-chapter p { max-width: 68ch; margin: 0; color: var(--dsw-alias-label-secondary); font-size: 14.5px; line-height: 1.92; text-wrap: pretty; }
.dsw-chapter-what p { color: var(--dsw-alias-label-primary); }
.dsw-rawfile { margin: 0 clamp(20px, 4vw, 50px) clamp(20px, 3vw, 34px); border: 1px solid var(--dsw-alias-border-l1); border-radius: var(--dsw-radius-lg); overflow: hidden; }
.dsw-rawfile summary { display: flex; align-items: center; gap: 8px; padding: 11px 14px; color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 600; cursor: pointer; list-style: none; }
.dsw-rawfile summary::-webkit-details-marker { display: none; }
.dsw-rawfile pre { margin: 0; max-height: 340px; overflow: auto; padding: 13px 15px; border-top: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); font-family: var(--ds-font-family-code, ui-monospace, monospace); font-size: 11.5px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.dsw-article-end { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 13px; margin: 0 clamp(20px, 4vw, 50px); padding: 20px 0 26px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dsw-article-end p { flex: 1 1 300px; margin: 0; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.75; }
.dsw-page-footer { display: flex; align-items: flex-start; gap: 9px; margin-top: 6px; padding: 26px 4px 4px; color: var(--dsw-alias-label-secondary); }
.dsw-page-footer p { max-width: 780px; margin: 0; font-size: 11px; line-height: 1.75; }

.dwd-subtabs { display: inline-flex; gap: 3px; padding: 4px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; corner-shape: round; background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); margin-bottom: 16px; }
.dwd-subtab { appearance: none; display: inline-flex; align-items: center; gap: 6px; height: 31px; padding: 0 13px; border: 0; border-radius: 999px; corner-shape: round; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 600; cursor: pointer; }
.dwd-subtab.is-active { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: 0 2px 8px color-mix(in srgb, var(--dsw-alias-label-primary) 14%, transparent); }
.dwd-subtab:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dwd-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 12px; }
.dwd-card { display: flex; flex-direction: column; min-width: 0; padding: 15px 16px 13px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-xl); background: var(--dsw-alias-bg-layer-1); }
.dwd-card-title { margin: 0; color: var(--dsw-alias-label-primary); font-size: 15px; line-height: 1.45; font-weight: 650; overflow-wrap: anywhere; }
.dwd-card-desc { flex: 1; margin: 8px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; line-height: 1.7; text-wrap: pretty; }
.dwd-card-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 5px 12px; margin-top: 10px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.dwd-card-foot { display: flex; align-items: center; gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dwd-card-foot .dsw-btn { margin-left: auto; }
.dwd-repo-panel { display: flex; flex-direction: column; gap: 12px; }
.dwd-repo { border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-xl); background: var(--dsw-alias-bg-layer-1); overflow: hidden; }
.dwd-repo-head { display: flex; align-items: center; gap: 10px; padding: 13px 16px; }
.dwd-repo-head strong { min-width: 0; flex: 1; color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 650; overflow-wrap: anywhere; }
.dwd-repo-skills { border-top: 1px solid var(--dsw-alias-border-l1); }
.dwd-repo-skill { display: flex; align-items: center; gap: 10px; padding: 10px 16px; }
.dwd-repo-skill + .dwd-repo-skill { border-top: 1px solid var(--dsw-alias-border-l1); }
.dwd-repo-skill-main { min-width: 0; flex: 1; }
.dwd-repo-skill-main strong { display: block; color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 620; }
.dwd-repo-skill-main span { display: block; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dwd-form { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; padding: 14px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-xl); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 80%, transparent); margin-bottom: 16px; }
.dwd-form .dsw-field { flex: 1 1 220px; margin-bottom: 0; }
.dwd-feedback { display: flex; align-items: center; gap: 8px; margin: 0 3px 14px; padding: 9px 13px; border-radius: var(--dsw-radius-md); font-size: 12.5px; line-height: 1.6; border: 1px solid var(--dsw-alias-border-l2); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 85%, transparent); color: var(--dsw-alias-label-primary); }
.dwd-feedback.is-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent); color: var(--dsw-alias-state-error-primary); }
.dwt-list { display: flex; flex-direction: column; gap: 10px; }
.dwt-row { display: flex; align-items: center; gap: 12px; padding: 13px 16px; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-xl); background: var(--dsw-alias-bg-layer-1); }
.dwt-row-main { min-width: 0; flex: 1; }
.dwt-row-main strong { display: block; color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 650; overflow-wrap: anywhere; }
.dwt-row-main span { display: block; margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 11.5px; line-height: 1.6; }
.dwt-row-actions { display: flex; align-items: center; gap: 8px; flex: none; }
@media (hover: hover) {
  .dsw-chip:hover:not(.is-active) { border-color: var(--dsw-alias-border-l4, var(--dsw-alias-border-l2)); background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); color: var(--dsw-alias-label-primary); }
  .dsw-search-clear:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent); color: var(--dsw-alias-label-primary); }
  .dwm-card:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--dsg-accent) 38%, var(--dsw-alias-border-l2)); box-shadow: 0 14px 30px -18px color-mix(in srgb, var(--dsg-accent) 45%, transparent); }
  .dsw-tab:hover:not(.is-active) { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); color: var(--dsw-alias-label-primary); }
  .dsw-icon-btn:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); }
  .dsw-btn-primary:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 86%, var(--dsw-alias-bg-base)); }
  .dsw-btn-secondary:hover { border-color: var(--dsw-alias-border-l4, var(--dsw-alias-border-l2)); background: var(--dsw-alias-bg-layer-2); }
  .dsw-back-btn:hover svg { transform: translateX(-2px); }
}
.dsw-back-btn svg { transition: transform 200ms ease; }
@keyframes dsw-spin { to { transform: rotate(360deg); } }
@keyframes dsw-shimmer { from { background-position: 130% 0; } to { background-position: -90% 0; } }
@media (max-width: 760px) {
  .dsw-shell { --dsw-shell-gutter: 16px; }
  .dsw-topbar-inner { min-height: 55px; gap: 8px; padding-top: 8px; padding-bottom: 8px; }
  .dsw-brand-copy { display: none; }
  .dsw-brand { margin-right: 0; }
  .dsw-tabs { flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; }
  .dsw-tabs::-webkit-scrollbar { display: none; }
  .dsw-searchbox input { font-size: 16px; }
  .dsw-chapter { grid-template-columns: 36px minmax(0, 1fr); gap: 11px; }
  .dsw-chapter-num { width: 34px; height: 34px; }
  .dsw-meta-strip { grid-template-columns: 1fr; }
}
@media (max-width: 520px) {
  .dsw-head-stats { display: flex; width: 100%; }
  .dsw-head-stat { flex: 1; min-width: 0; padding: 1px 9px; }
  .dsw-tab { height: 31px; padding: 0 10px; font-size: 12px; }
  .dwt-row { flex-direction: column; align-items: stretch; }
  .dwt-row-actions { justify-content: flex-end; }
}
@media (prefers-reduced-motion: reduce) {
  .dsw-shell *, .dsw-shell *::before, .dsw-shell *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; }
}
`

function SkillActions({ t, entry, busy, onToggle, onDelete, size }) {
  if (!entry.canToggle && !entry.canDelete) return null
  return (
    <Fragment>
      {entry.canToggle && (
        <Toggle
          on={entry.enabled}
          busy={busy === `${entry.uid}:toggle`}
          disabled={!entry.valid}
          label={entry.enabled ? tr(t, 'toggleOn') : tr(t, 'toggleOff')}
          onClick={() => onToggle(entry)}
        />
      )}
      {entry.canDelete && (
        <button type="button" className="dsw-icon-btn" title={tr(t, 'deleteLabel')} aria-label={`${tr(t, 'deleteLabel')} ${entry.name}`} onClick={() => onDelete(entry)}>
          <TrashIcon size={15} />
        </button>
      )}
    </Fragment>
  )
}

function SkillCard({ t, entry, busy, onToggle, onDelete, onOpen }) {
  const tone = toneOf(groupMeta(entry.group).tone)
  return (
    <article className={`dwm-card dsg-tone-${tone}`} data-skill={entry.name} data-group={entry.group}>
      <div className="dwm-card-top">
        <span className="dsw-source-tag"><span className="dsw-chip-dot" />{entry.rootLabel}</span>
        <span className={`dsw-mode${entry.valid && !entry.shadowed ? '' : ' dsw-mode-invalid'}`}>{invocationTag(t, entry)}</span>
      </div>
      <h3 className="dwm-card-title">
        <button type="button" className="dwm-card-link" title={tr(t, 'openTitle', { name: entry.name })} onClick={() => onOpen(entry)}>{entry.title}</button>
      </h3>
      <div className="dwm-card-slug">{entry.name}</div>
      <p className="dwm-card-summary">{entry.summary || '—'}</p>
      <div className="dwm-card-foot">
        <span className="dwm-card-meta">
          {entry.repo ? <span className="dsw-chip-dot" aria-hidden="true" /> : <FolderIcon size={13} />}
          {entry.repo ? <span>{entry.repo.label}</span> : <code title={entry.path || ''}>{entry.path || entry.rootLabel}</code>}
        </span>
        <SkillActions t={t} entry={entry} busy={busy} onToggle={onToggle} onDelete={onDelete} size="compact" />
      </div>
    </article>
  )
}

function ManageToolbar({ t, query, onQuery, searchRef, groups, counts, totalMatched, activeGroup, onGroup }) {
  return (
    <section className="dsw-toolbar" aria-label={tr(t, 'searchLabel')}>
      <div className="dsw-searchbox">
        <SearchIcon size={17} />
        <input
          ref={searchRef}
          className="dsw-search-input"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder={tr(t, 'searchPlaceholder')}
          aria-label={tr(t, 'searchLabel')}
        />
        {query ? (
          <button type="button" className="dsw-search-clear" aria-label={tr(t, 'searchClear')} onClick={() => { onQuery(''); if (searchRef.current) searchRef.current.focus() }}>
            <XIcon size={15} />
          </button>
        ) : null}
      </div>
      <div className="dsw-chips" role="group" aria-label={tr(t, 'filterLabel')}>
        <span className="dsw-filter-label">{tr(t, 'filterLabel')}</span>
        <button type="button" className={`dsw-chip${activeGroup === 'all' ? ' is-active' : ''}`} aria-pressed={activeGroup === 'all'} data-group-id="all" onClick={() => onGroup('all')}>
          {tr(t, 'filterAll')}<span className="dsw-chip-count">{totalMatched}</span>
        </button>
        {groups.map((group) => (
          <button
            key={group.id}
            type="button"
            className={`dsw-chip${activeGroup === group.id ? ' is-active' : ''}`}
            aria-pressed={activeGroup === group.id}
            data-group-id={group.id}
            onClick={() => onGroup(group.id)}
          >
            <span className="dsw-chip-dot" />{tr(t, group.label)}<span className="dsw-chip-count">{counts.get(group.id) || 0}</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function SkillDetail({ t, entry, busy, onToggle, onDelete, onBack, backRef }) {
  const [live, setLive] = useState(null)
  const [liveError, setLiveError] = useState(null)
  useEffect(() => {
    let alive = true
    setLive(null)
    setLiveError(null)
    if (!entry.path) return undefined
    ;(async () => {
      try {
        let payload = null
        if (entry.via === 'manager') {
          payload = await apiJson(`${MANAGER}/detail`, { method: 'POST', body: { root: entry.rootKey, name: entry.name } })
        } else if (entry.path) {
          payload = await apiJson(`api/dsh-skill-explorer/read?name=${encodeURIComponent(entry.name)}&path=${encodeURIComponent(entry.path)}`)
        }
        if (alive) setLive(payload)
      } catch (caught) {
        if (alive) setLiveError(caught)
      }
    })()
    return () => { alive = false }
  }, [entry])
  const guide = entry.guide
  const tone = toneOf(groupMeta(entry.group).tone)
  const rawBody = live ? (live.content || live.body || live.document || '') : ''
  return (
    <div className={`dsw-detail-page dsg-tone-${tone}`}>
      <div className="dsw-detail-top">
        <button ref={backRef} type="button" className="dsw-back-btn" onClick={onBack}><ArrowLeftIcon size={15} />{tr(t, 'back')}</button>
        <span className="dsw-article-origin">{entry.rootLabel} · {entry.name}</span>
      </div>
      <article className={`dsw-article dsg-tone-${tone}`} data-detail={entry.name}>
        <header className="dsw-article-head">
          <div className="dsw-article-top">
            <span className="dsw-source-tag"><span className="dsw-chip-dot" />{entry.rootLabel}</span>
            <span className={`dsw-mode${entry.valid && !entry.shadowed ? '' : ' dsw-mode-invalid'}`}>{invocationTag(t, entry)}</span>
          </div>
          <h1 className="dsw-article-title">{entry.title}</h1>
          <div className="dsw-article-slug">{entry.name}</div>
          <p className="dsw-article-lead">{entry.summary || entry.description || '—'}</p>
          <div className="dsw-article-actions">
            {entry.canToggle && (
              <span className="dsw-switch-wrap">
                <Toggle
                  on={entry.enabled}
                  busy={busy === `${entry.uid}:toggle`}
                  disabled={!entry.valid}
                  label={entry.enabled ? tr(t, 'toggleOn') : tr(t, 'toggleOff')}
                  onClick={() => onToggle(entry)}
                />
                <span>{entry.enabled ? tr(t, 'toggleOn').replace(/（.*）$/, '') : tr(t, 'toggleOff').replace(/（.*）$/, '')}</span>
              </span>
            )}
            {entry.canDelete && (
              <button type="button" className="dsw-btn dsw-btn-danger dsw-btn-sm" onClick={() => onDelete(entry)}><TrashIcon size={14} />{tr(t, 'deleteLabel')}</button>
            )}
            {entry.repo && (
              <a className="dsw-link-btn" href={entry.repo.url} target="_blank" rel="noreferrer"><LinkIcon size={14} />{entry.repo.label}</a>
            )}
            {!entry.canDelete && !entry.mutable && (
              <span className="dsw-path-line" title={tr(t, 'deleteNotAvailable')}><FolderIcon size={14} /><span>{tr(t, 'groupRegistryHint')}</span></span>
            )}
            {entry.path && (
              <span className="dsw-path-line">
                <FolderIcon size={14} />
                <code>{entry.path}</code>
              </span>
            )}
          </div>
          <div className="dsw-meta-strip">
            <div className="dsw-meta-item"><span>{tr(t, 'guideSource')}</span><strong>{entry.rootLabel}</strong></div>
            <div className="dsw-meta-item"><span>{tr(t, 'guideInvoke')}</span><strong>{invocationTag(t, entry)}</strong></div>
            <div className="dsw-meta-item"><span>{tr(t, 'pathLabel')}</span><strong>{entry.path || '—'}</strong></div>
          </div>
        </header>
        {guide ? (
          <div className="dsw-chapters">
            {CHAPTERS.map((chapter) => (
              <section key={chapter.key} className={`dsw-chapter dsw-chapter-${chapter.key}`}>
                <div className="dsw-chapter-side" aria-hidden="true"><span className="dsw-chapter-num">{chapter.number}</span></div>
                <div className="dsw-chapter-content">
                  <div className="dsw-chapter-head"><ChapterIcon kind={chapter.key} size={18} /><h3>{tr(t, chapter.label)}</h3></div>
                  <p>{guide.sections[chapter.key]}</p>
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="dsw-chapters"><div className="dsw-chapter"><div className="dsw-chapter-content"><p>{tr(t, 'guideMissing')}</p></div></div></div>
        )}
        {entry.path && (rawBody || liveError) && (
          <details className="dsw-rawfile">
            <summary><FolderIcon size={14} />{tr(t, 'rawFile')}{liveError ? ` · ${tr(t, 'discoverError', { error: errorMessage(liveError) })}` : ''}</summary>
            {rawBody ? <pre>{rawBody}</pre> : null}
          </details>
        )}
        <footer className="dsw-article-end">
          <p>{tr(t, 'footerNote')}</p>
          <button type="button" className="dsw-btn dsw-btn-secondary" onClick={onBack}>{tr(t, 'browseAgain')}<ArrowRightIcon size={14} /></button>
        </footer>
      </article>
    </div>
  )
}

function ManageView({ t, data, reload, notify }) {
  const [query, setQuery] = useState('')
  const [activeGroup, setActiveGroup] = useState('all')
  const [selectedUid, setSelectedUid] = useState(null)
  const [busy, setBusy] = useState(null)
  const [confirmEntry, setConfirmEntry] = useState(null)
  const scrollerRef = useRef(null)
  const searchRef = useRef(null)
  const backRef = useRef(null)
  const savedScrollRef = useRef(0)
  const savedLastOpenedRef = useRef(null)

  const entries = useMemo(() => buildSkills(data), [data])
  const withUids = useMemo(() => entries.map((entry, index) => ({ ...entry, uid: `${entry.via}:${entry.rootKey}:${entry.name}:${index}` })), [entries])
  const tokens = useMemo(() => normalize(query).trim().split(/\s+/).filter(Boolean), [query])
  const queryFiltered = useMemo(
    () => withUids.filter((entry) => tokens.every((token) => searchIndex(entry).includes(token))),
    [withUids, tokens],
  )
  const counts = useMemo(() => {
    const next = new Map()
    for (const entry of queryFiltered) next.set(entry.group, (next.get(entry.group) || 0) + 1)
    return next
  }, [queryFiltered])
  const groups = useMemo(() => GROUPS.filter((group) => (counts.get(group.id) || 0) > 0), [counts])
  const visible = useMemo(
    () => activeGroup === 'all' ? queryFiltered : queryFiltered.filter((entry) => entry.group === activeGroup),
    [queryFiltered, activeGroup],
  )
  const grouped = useMemo(() => GROUPS.map((group) => ({ ...group, items: visible.filter((entry) => entry.group === group.id) })).filter((group) => group.items.length > 0), [visible])
  const selected = selectedUid ? withUids.find((entry) => entry.uid === selectedUid) || null : null

  const openDetail = useCallback((entry) => {
    const scroller = scrollerRef.current
    savedScrollRef.current = scroller ? scroller.scrollTop : 0
    savedLastOpenedRef.current = entry.uid
    setSelectedUid(entry.uid)
  }, [])
  const closeDetail = useCallback(() => setSelectedUid(null), [])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    if (selectedUid) {
      if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      else scroller.scrollTop = 0
      if (backRef.current && typeof backRef.current.focus === 'function') backRef.current.focus({ preventScroll: true })
    }
  }, [selectedUid])

  const toggleSkill = useCallback(async (entry) => {
    const key = `${entry.uid}:toggle`
    setBusy(key)
    try {
      await toggleEntry(entry)
      await reload()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'actionFailed', { error: errorMessage(caught) }) })
    } finally {
      setBusy(null)
    }
  }, [notify, reload, t])

  const deleteSkill = useCallback(async (entry) => {
    setConfirmEntry(null)
    const key = `${entry.uid}:delete`
    setBusy(key)
    try {
      await apiJson(`${MANAGER}/delete`, { method: 'POST', body: { root: entry.rootKey, name: entry.name, ...(entry.workspace ? { workspace: entry.workspace } : {}) } })
      setSelectedUid((current) => (current === entry.uid ? null : current))
      await reload()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'actionFailed', { error: errorMessage(caught) }) })
    } finally {
      setBusy(null)
    }
  }, [notify, reload, t])

  const resetAll = useCallback(() => {
    setQuery('')
    setActiveGroup('all')
    const input = searchRef.current
    if (input && typeof input.focus === 'function') input.focus()
  }, [])

  const scroller = scrollerRef.current
  if (selected) {
    return (
      <div className="dsw-panel-inner" ref={scrollerRef}>
        <SkillDetail
          t={t}
          entry={selected}
          busy={busy}
          onToggle={toggleSkill}
          onDelete={setConfirmEntry}
          onBack={closeDetail}
          backRef={backRef}
        />
        {confirmEntry && (
          <Modal
            title={tr(t, 'deleteConfirmTitle', { name: confirmEntry.name })}
            onClose={() => setConfirmEntry(null)}
            closeLabel={tr(t, 'searchClear')}
            footer={(
              <Fragment>
                <button type="button" className="dsw-btn dsw-btn-secondary" onClick={() => setConfirmEntry(null)}>{tr(t, 'reset')}</button>
                <button type="button" className="dsw-btn dsw-btn-danger" onClick={() => deleteSkill(confirmEntry)}>{tr(t, 'deleteConfirmAction')}</button>
              </Fragment>
            )}
          >
            <p>{tr(t, 'deleteConfirmBody')}</p>
          </Modal>
        )}
      </div>
    )
  }
  return (
    <div className="dsw-panel-inner" ref={scrollerRef}>
      <header className="dsw-page-head">
        <div>
          <h1>{tr(t, 'manageTitle')}</h1>
          <p>{tr(t, 'manageLede')}</p>
        </div>
        <div className="dsw-head-stats" aria-hidden="true">
          <div className="dsw-head-stat"><strong>{withUids.length}</strong><span>{tr(t, 'statSkills')}</span></div>
          <div className="dsw-head-stat"><strong>{groups.length || GROUPS.length}</strong><span>{tr(t, 'statSources')}</span></div>
          <div className="dsw-head-stat"><strong>{withUids.filter((entry) => entry.canToggle).length}</strong><span>{tr(t, 'statToggleable')}</span></div>
        </div>
      </header>
      <ManageToolbar
        t={t}
        query={query}
        onQuery={setQuery}
        searchRef={searchRef}
        groups={GROUPS}
        counts={counts}
        totalMatched={queryFiltered.length}
        activeGroup={activeGroup}
        onGroup={setActiveGroup}
      />
      <div className="dsw-results">
        <p aria-live="polite">
          {query.trim() !== '' || activeGroup !== 'all' ? tr(t, 'resultsFound', { count: visible.length }) : tr(t, 'resultsAll', { count: visible.length })}
          {query.trim() !== '' && <span className="dsw-query-echo">{tr(t, 'queryEcho', { query: query.trim() })}</span>}
          {(query.trim() !== '' || activeGroup !== 'all') && <button type="button" className="dsw-reset-link" onClick={resetAll}>{tr(t, 'reset')}</button>}
        </p>
      </div>
      {visible.length > 0 ? (
        grouped.map((group) => {
          const tone = toneOf(group.tone)
          return (
            <section key={group.id} className={`dsw-group dsg-tone-${tone}`} data-group={group.id} aria-labelledby={`dsw-group-${group.id}`}>
              <div className="dsw-group-head">
                <span className="dsw-group-icon"><FolderIcon size={19} /></span>
                <div className="dsw-group-copy">
                  <div className="dsw-group-title-row">
                    <h2 id={`dsw-group-${group.id}`}>{tr(t, group.label)}</h2>
                    <span className="dsw-group-count">{tr(t, 'groupCount', { count: group.items.length })}</span>
                  </div>
                  <p>{tr(t, group.hint)}</p>
                </div>
              </div>
              <div className="dsw-grid">
                {group.items.map((entry) => (
                  <SkillCard key={entry.uid} t={t} entry={entry} busy={busy} onToggle={toggleSkill} onDelete={setConfirmEntry} onOpen={openDetail} />
                ))}
              </div>
            </section>
          )
        })
      ) : (
        <NoticeState icon={<SearchIcon size={26} />} title={tr(t, 'discoverEmpty')} />
      )}
      {confirmEntry && (
        <Modal
          title={tr(t, 'deleteConfirmTitle', { name: confirmEntry.name })}
          onClose={() => setConfirmEntry(null)}
          closeLabel={tr(t, 'searchClear')}
          footer={(
            <Fragment>
              <button type="button" className="dsw-btn dsw-btn-secondary" onClick={() => setConfirmEntry(null)}>{tr(t, 'reset')}</button>
              <button type="button" className="dsw-btn dsw-btn-danger" onClick={() => deleteSkill(confirmEntry)}>{tr(t, 'deleteConfirmAction')}</button>
            </Fragment>
          )}
        >
          <p>{tr(t, 'deleteConfirmBody')}</p>
        </Modal>
      )}
    </div>
  )
}

function DestinationDialog({ t, destinations, onClose, onPick }) {
  return (
    <Modal title={tr(t, 'installTo')} onClose={onClose} closeLabel={tr(t, 'searchClear')}>
      <div className="dsw-dest-list">
        {destinations.map((destination) => (
          <button key={`${destination.key}:${destination.path || ''}`} type="button" className="dsw-dest" disabled={destination.available === false} onClick={() => onPick(destination)}>
            <FolderIcon size={17} />
            <span className="dsw-dest-main">
              <strong>{destination.label || destination.key}</strong>
              <code>{destination.path}</code>
            </span>
            {destination.available === false && <span className="dsw-mode">{tr(t, 'destinationUnavailable')}</span>}
          </button>
        ))}
      </div>
    </Modal>
  )
}

function normalizeCatalogItem(item, catalog) {
  if (catalog === 'clawhub') {
    return {
      ...item,
      catalog: 'clawhub',
      owner: item.owner || item.author || '',
      slug: item.slug || item.name || '',
      name: item.name || item.title || item.slug || '',
      description: item.description || item.summary || '',
    }
  }
}

function catalogItems(payload, catalog) {
  const list = payload && (payload.items || payload.entries || payload.skills || payload.results || (Array.isArray(payload) ? payload : []))
  return (Array.isArray(list) ? list : []).map((item) => normalizeCatalogItem(item, catalog)).filter((item) => item.name)
}

function itemMeta(t, item) {
  const stats = []
  if (typeof item.installs === 'number') stats.push(`${item.installs.toLocaleString()} ${tr(t, 'installs')}`)
  else if (typeof item.downloads === 'number') stats.push(`${item.downloads.toLocaleString()} ${tr(t, 'downloads')}`)
  else if (typeof item.stars === 'number') stats.push(`${item.stars.toLocaleString()} ${tr(t, 'stars')}`)
  if (item.version) stats.push(`v${item.version}`)
  return stats
}

function DiscoverView({ t, manager, reload, notify }) {
  const [subTab, setSubTab] = useState('clawhub')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [clawhubItems, setClawhubItems] = useState([])
  const [repos, setRepos] = useState([])
  const [githubForm, setGithubForm] = useState({ url: '', ref: '', subdirectory: '' })
  const [githubBusy, setGithubBusy] = useState(false)
  const [installTarget, setInstallTarget] = useState(null)
  const destinations = (manager && manager.writeDestinations) || []

  const fetchClawhub = useCallback(async (searchQuery) => {
    setStatus('loading')
    setError(null)
    try {
      const params = new URLSearchParams()
      if (searchQuery.trim() !== '') params.set('q', searchQuery.trim())
      const payload = await apiJson(`${MANAGER}/clawhub/${searchQuery.trim() !== '' ? 'search' : 'list'}${params.toString() ? `?${params.toString()}` : ''}`)
      setClawhubItems(catalogItems(payload, 'clawhub'))
      setStatus('ready')
    } catch (caught) {
      setError(caught)
      setStatus('error')
    }
  }, [])

  const fetchRepos = useCallback(async () => {
    const payload = await apiJson(`${MANAGER}/repositories`)
    const list = Array.isArray(payload) ? payload : (payload && payload.repositories) || []
    setRepos(list)
  }, [])

  useEffect(() => {
    if (subTab === 'clawhub') fetchClawhub('')
    else if (subTab === 'skillhub') { /* informational sub-tab; no API fetch needed */ }
    else fetchRepos().catch((caught) => notify({ tone: 'error', text: tr(t, 'discoverError', { error: errorMessage(caught) }) }))
  }, [subTab, fetchClawhub, fetchRepos, notify, t])

  const submitInstall = useCallback(async (target, destination) => {
    setInstallTarget(null)
    try {
      await apiJson(`${MANAGER}/catalog/install`, { method: 'POST', body: { ...target, root: destination.key, ...(destination.key === 'project' || destination.workspace ? { workspace: destination.workspace } : {}) } })
      notify({ tone: 'ok', text: tr(t, 'installSuccess', { name: target.name }) })
      await reload()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'installFailed', { error: errorMessage(caught) }) })
    }
  }, [notify, reload, t])

  const addRepo = useCallback(async () => {
    if (githubForm.url.trim() === '') return
    setGithubBusy(true)
    try {
      const body = { url: githubForm.url.trim() }
      if (githubForm.ref.trim() !== '') body.ref = githubForm.ref.trim()
      if (githubForm.subdirectory.trim() !== '') body.subdirectory = githubForm.subdirectory.trim()
      const repo = await apiJson(`${MANAGER}/repositories/add`, { method: 'POST', body })
      notify({ tone: 'ok', text: tr(t, 'githubAddSuccess') })
      setGithubForm({ url: '', ref: '', subdirectory: '' })
      try { await apiJson(`${MANAGER}/repositories/refresh`, { method: 'POST', body: { id: repo.id } }) } catch {}
      await fetchRepos()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'discoverError', { error: errorMessage(caught) }) })
    } finally {
      setGithubBusy(false)
    }
  }, [githubForm, fetchRepos, notify, t])

  const refreshRepo = useCallback(async (repo) => {
    setGithubBusy(true)
    try {
      await apiJson(`${MANAGER}/repositories/refresh`, { method: 'POST', body: { id: repo.id } })
      await fetchRepos()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'discoverError', { error: errorMessage(caught) }) })
    } finally {
      setGithubBusy(false)
    }
  }, [fetchRepos, notify, t])

  const removeRepo = useCallback(async (repo) => {
    try {
      await apiJson(`${MANAGER}/repositories/remove`, { method: 'POST', body: { id: repo.id } })
      await fetchRepos()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'discoverError', { error: errorMessage(caught) }) })
    }
  }, [fetchRepos, notify, t])

  const installRepoSkill = useCallback(async (repo, skill, destination) => {
    setInstallTarget(null)
    try {
      await apiJson(`${MANAGER}/repositories/install`, { method: 'POST', body: { id: repo.id, path: skill.path, root: destination.key, ...(destination.workspace ? { workspace: destination.workspace } : {}) } })
      notify({ tone: 'ok', text: tr(t, 'installSuccess', { name: skill.name }) })
      await reload()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'installFailed', { error: errorMessage(caught) }) })
    }
  }, [notify, reload, t])

  const search = useCallback(() => {
    if (subTab === 'clawhub') fetchClawhub(query)
  }, [subTab, query, fetchClawhub])

  const items = subTab === 'clawhub' ? clawhubItems : []
  const loading = status === 'loading'
  return (
    <div className="dsw-panel-inner">
      <header className="dsw-page-head">
        <div>
          <h1>{tr(t, 'discoverTitle')}</h1>
          <p>{tr(t, 'discoverLede')}</p>
        </div>
      </header>
      <div className="dwd-subtabs" role="tablist" aria-label={tr(t, 'discoverSearchLabel')}>
        {[['clawhub', 'sourceClawhub'], ['github', 'sourceGithub']].map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={subTab === id} className={`dwd-subtab${subTab === id ? ' is-active' : ''}`} data-discover-tab={id} onClick={() => setSubTab(id)}>
            <CloudIcon size={14} />{tr(t, label)}
          </button>
        ))}
      </div>
      {subTab === 'clawhub' && (
        <div className="dsw-toolbar" aria-label={tr(t, 'discoverSearchLabel')}>
          <div className="dsw-searchbox">
            <SearchIcon size={17} />
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') search() }}
              placeholder={tr(t, 'discoverSearchPlaceholder')}
              aria-label={tr(t, 'discoverSearchLabel')}
            />
            {query ? <button type="button" className="dsw-search-clear" aria-label={tr(t, 'searchClear')} onClick={() => { setQuery(''); if (subTab === 'clawhub') fetchClawhub('') }}><XIcon size={15} /></button> : null}
            <button type="button" className="dsw-btn dsw-btn-primary dsw-btn-sm" onClick={search} disabled={loading}>{loading ? <Spinner /> : <SearchIcon size={14} />}{tr(t, 'clawhubSearch')}</button>
          </div>
        </div>
      )}
      {subTab === 'github' && (
        <form className="dwd-form" onSubmit={(event) => { event.preventDefault(); addRepo() }}>
          <label className="dsw-field"><span>{tr(t, 'githubUrlLabel')}</span>
            <input value={githubForm.url} maxLength={2048} required placeholder={tr(t, 'githubUrlPlaceholder')} aria-label={tr(t, 'githubUrlLabel')} onChange={(event) => setGithubForm((current) => ({ ...current, url: event.target.value }))} />
          </label>
          <label className="dsw-field"><span>{tr(t, 'githubRefLabel')}</span>
            <input value={githubForm.ref} maxLength={512} aria-label={tr(t, 'githubRefLabel')} onChange={(event) => setGithubForm((current) => ({ ...current, ref: event.target.value }))} />
          </label>
          <label className="dsw-field"><span>{tr(t, 'githubDirLabel')}</span>
            <input value={githubForm.subdirectory} maxLength={512} aria-label={tr(t, 'githubDirLabel')} onChange={(event) => setGithubForm((current) => ({ ...current, subdirectory: event.target.value }))} />
          </label>
          <button type="submit" className="dsw-btn dsw-btn-primary" disabled={githubBusy}>{githubBusy ? <Spinner /> : null}{tr(t, 'githubAdd')}</button>
        </form>
      )}
      {error && <p className="dwd-feedback is-error" role="alert">{tr(t, 'discoverError', { error: errorMessage(error) })}</p>}
      {subTab === 'github' ? (
        repos.length > 0 ? (
          <div className="dwd-repo-panel">
            <h2 style={{ margin: '0 3px' }}>{tr(t, 'githubRepos')}</h2>
            {repos.map((repo) => (
              <div key={repo.id} className="dwd-repo">
                <div className="dwd-repo-head">
                  <strong>{repo.owner}/{repo.name}</strong>
                  <button type="button" className="dsw-btn dsw-btn-secondary dsw-btn-sm" onClick={() => refreshRepo(repo)} disabled={githubBusy}><RefreshIcon size={13} />{tr(t, 'githubRefresh')}</button>
                  <button type="button" className="dsw-btn dsw-btn-danger dsw-btn-sm" onClick={() => removeRepo(repo)} disabled={githubBusy}>{tr(t, 'githubRemove')}</button>
                </div>
                <div className="dwd-repo-skills">
                  {(repo.skills || []).length > 0 ? (repo.skills || []).map((skill) => (
                    <div key={skill.path || skill.name} className="dwd-repo-skill">
                      <span className="dwd-repo-skill-main">
                        <strong>{skill.name}</strong>
                        <span>{skill.description || skill.path}</span>
                      </span>
                      <button type="button" className="dsw-btn dsw-btn-secondary dsw-btn-sm" onClick={() => setInstallTarget({ kind: 'repo', repo, skill })} disabled={!skill.valid && skill.valid !== undefined}>{tr(t, 'installLabel')}</button>
                    </div>
                  )) : <div className="dwd-repo-skill"><span className="dwd-repo-skill-main"><span>{tr(t, 'discoverEmpty')}</span></span></div>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <NoticeState icon={<CloudIcon size={26} />} title={tr(t, 'githubEmpty')} />
        )
      ) : loading ? (
        <div className="dsw-skeleton-grid" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((index) => <span key={index} className="dsw-skeleton-card" />)}</div>
      ) : items.length > 0 ? (
        <div className="dwd-grid">
          {items.map((item, index) => (
            <article key={`${item.catalog}:${item.owner || item.source}:${item.slug || item.skillId}:${index}`} className="dwd-card" data-catalog={item.catalog} data-name={item.name}>
              <h3 className="dwd-card-title">{item.name}</h3>
              <p className="dwd-card-desc">{item.description || '—'}</p>
              {itemMeta(t, item).length > 0 && <div className="dwd-card-meta">{itemMeta(t, item).map((stat) => <span key={stat}>{stat}</span>)}</div>}
              <div className="dwd-card-foot">
                <button type="button" className="dsw-btn dsw-btn-secondary dsw-btn-sm" onClick={() => setInstallTarget({ kind: 'catalog', target: item })} disabled={destinations.length === 0}>{tr(t, 'installLabel')}</button>
              </div>
            </article>
          ))}
        </div>
      ) : status === 'error' ? null : (
        <NoticeState icon={<CloudIcon size={26} />} title={tr(t, 'discoverEmpty')} />
      )}
      {installTarget && (
        <DestinationDialog
          t={t}
          destinations={destinations}
          onClose={() => setInstallTarget(null)}
          onPick={(destination) => {
            if (installTarget.kind === 'catalog') submitInstall(installTarget.target, destination)
            else installRepoSkill(installTarget.repo, installTarget.skill, destination)
          }}
        />
      )}
    </div>
  )
}

function trashRootLabel(trashEntry) {
  const root = trashEntry.root
  if (!root) return trashEntry.rootKey || '—'
  if (typeof root === 'string') return root
  return root.label || root.key || '—'
}

function TrashView({ t, trash, reload, notify }) {
  const [busy, setBusy] = useState(null)
  const [purgeEntry, setPurgeEntry] = useState(null)
  const restore = useCallback(async (entry) => {
    setBusy(entry.id)
    try {
      await apiJson(`${MANAGER}/trash-restore`, { method: 'POST', body: { id: entry.id } })
      notify({ tone: 'ok', text: tr(t, 'restoreSuccess', { name: entry.name }) })
      await reload()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'actionFailed', { error: errorMessage(caught) }) })
    } finally {
      setBusy(null)
    }
  }, [notify, reload, t])
  const purge = useCallback(async (entry) => {
    setPurgeEntry(null)
    setBusy(entry.id)
    try {
      await apiJson(`${MANAGER}/trash-delete`, { method: 'POST', body: { id: entry.id } })
      notify({ tone: 'ok', text: tr(t, 'purgeSuccess', { name: entry.name }) })
      await reload()
    } catch (caught) {
      notify({ tone: 'error', text: tr(t, 'actionFailed', { error: errorMessage(caught) }) })
    } finally {
      setBusy(null)
    }
  }, [notify, reload, t])
  if (!trash || trash.length === 0) {
    return (
      <div className="dsw-panel-inner">
        <header className="dsw-page-head"><div><h1>{tr(t, 'trashTitle')}</h1><p>{tr(t, 'trashLede')}</p></div></header>
        <NoticeState icon={<TrashIcon size={26} />} title={tr(t, 'trashEmpty')} />
      </div>
    )
  }
  return (
    <div className="dsw-panel-inner">
      <header className="dsw-page-head">
        <div><h1>{tr(t, 'trashTitle')}</h1><p>{tr(t, 'trashLede')}</p></div>
        <div className="dsw-head-stats"><div className="dsw-head-stat"><strong>{trash.length}</strong><span>{tr(t, 'trashCount', { count: trash.length })}</span></div></div>
      </header>
      <div className="dwt-list">
        {trash.map((entry) => (
          <div key={entry.id} className="dwt-row" data-trash={entry.name}>
            <span className="dwt-row-main">
              <strong>{entry.name}</strong>
              <span>
                {entry.deletedAt ? tr(t, 'trashDeletedAt', { time: new Date(entry.deletedAt).toLocaleString() }) : ''}
                {entry.deletedAt ? ' · ' : ''}
                {tr(t, 'trashFrom', { root: trashRootLabel(entry) })}
              </span>
            </span>
            <span className="dwt-row-actions">
              <button type="button" className="dsw-btn dsw-btn-secondary dsw-btn-sm" disabled={busy === entry.id} onClick={() => restore(entry)}>{busy === entry.id ? <Spinner /> : <RefreshIcon size={13} />}{tr(t, 'trashRestore')}</button>
              <button type="button" className="dsw-btn dsw-btn-danger dsw-btn-sm" disabled={busy === entry.id} onClick={() => setPurgeEntry(entry)}>{tr(t, 'trashPurge')}</button>
            </span>
          </div>
        ))}
      </div>
      {purgeEntry && (
        <Modal
          title={tr(t, 'trashPurgeConfirmTitle', { name: purgeEntry.name })}
          onClose={() => setPurgeEntry(null)}
          closeLabel={tr(t, 'searchClear')}
          footer={(
            <Fragment>
              <button type="button" className="dsw-btn dsw-btn-secondary" onClick={() => setPurgeEntry(null)}>{tr(t, 'reset')}</button>
              <button type="button" className="dsw-btn dsw-btn-danger" onClick={() => purge(purgeEntry)}>{tr(t, 'trashPurgeConfirmAction')}</button>
            </Fragment>
          )}
        >
          <p>{tr(t, 'trashPurgeConfirmBody')}</p>
        </Modal>
      )}
    </div>
  )
}

const WORKBENCH_TABS = [
  { id: 'manage', label: 'tabManage', Icon: FolderIcon },
  { id: 'discover', label: 'tabDiscover', Icon: CloudIcon },
  { id: 'trash', label: 'tabTrash', Icon: TrashIcon },
]

function SkillWorkbenchPage({ t }) {
  const { status, error, data, reload } = useWorkbenchData()
  const [activeTab, setActiveTab] = useState('manage')
  const [visited, setVisited] = useState(() => new Set(['manage']))
  const [notice, setNotice] = useState(null)
  const tabRefs = useRef({})
  const noticeTimerRef = useRef(null)

  const notify = useCallback((next) => {
    setNotice(next)
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current)
    noticeTimerRef.current = setTimeout(() => setNotice(null), 4200)
  }, [])
  useEffect(() => () => { if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current) }, [])

  const selectTab = useCallback((id) => {
    setActiveTab(id)
    setVisited((current) => (current.has(id) ? current : new Set([...current, id])))
  }, [])
  const onTabKeyDown = useCallback((event, index) => {
    let next = null
    if (event.key === 'ArrowRight') next = (index + 1) % WORKBENCH_TABS.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + WORKBENCH_TABS.length) % WORKBENCH_TABS.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = WORKBENCH_TABS.length - 1
    if (next === null) return
    event.preventDefault()
    const id = WORKBENCH_TABS[next].id
    selectTab(id)
    const target = tabRefs.current[id]
    if (target && typeof target.focus === 'function') target.focus()
  }, [selectTab])

  const manager = data && data.manager
  const trashCount = (manager && Array.isArray(manager.trash)) ? manager.trash.length : 0
  const guideCount = data && data.guide && Array.isArray(data.guide.skills) ? data.guide.skills.length : 0

  return (
    <div className="dsw-shell">
      <style data-dsw-styles="">{CSS}</style>
      <header className="dsw-topbar">
        <div className="dsw-topbar-inner">
          <div className="dsw-brand">
            <span className="dsw-brand-mark" aria-hidden="true"><BookIcon size={17} /></span>
            <span className="dsw-brand-copy">
              <strong>{tr(t, 'panelTitle')}</strong>
              <small>{tr(t, 'workbenchSubtitle')}</small>
            </span>
          </div>
          <div className="dsw-tabs" role="tablist" aria-label={tr(t, 'workbenchTabs')}>
            {WORKBENCH_TABS.map((tab, index) => {
              const selected = activeTab === tab.id
              const Icon = tab.Icon
              return (
                <button
                  key={tab.id}
                  ref={(node) => { tabRefs.current[tab.id] = node }}
                  id={`dsw-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`dsw-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={`dsw-tab${selected ? ' is-active' : ''}`}
                  data-workbench-tab={tab.id}
                  onClick={() => selectTab(tab.id)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                >
                  <Icon size={14} />
                  <span>{tr(t, tab.label)}</span>
                  {tab.id === 'trash' && trashCount > 0 && <span className="dsw-tab-badge">{trashCount}</span>}
                </button>
              )
            })}
          </div>
        </div>
      </header>
      <div className="dsw-panels">
        {notice && <div className={`dwd-feedback${notice.tone === 'error' ? ' is-error' : ''}`} role={notice.tone === 'error' ? 'alert' : 'status'} style={{ margin: '10px var(--dsw-shell-gutter) 0' }}>{notice.text}</div>}
        {visited.has('manage') && (
          <div id="dsw-panel-manage" role="tabpanel" aria-labelledby="dsw-tab-manage" hidden={activeTab !== 'manage'} className="dsw-panel">
            {status === 'loading' ? (
              <div className="dsw-panel-inner">
                <p className="dwd-feedback"><Spinner />{tr(t, 'loadingSkills')}</p>
                <div className="dsw-skeleton-grid" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((index) => <span key={index} className="dsw-skeleton-card" />)}</div>
              </div>
            ) : status === 'error' ? (
              <div className="dsw-panel-inner">
                <NoticeState icon={<BookIcon size={26} />} title={tr(t, 'errorTitle')} body={tr(t, 'errorBody')} actionLabel={tr(t, 'retry')} onAction={reload} tone="error" />
              </div>
            ) : (
              <ManageView t={t} data={data} reload={reload} notify={notify} />
            )}
          </div>
        )}
        {visited.has('discover') && (
          <div id="dsw-panel-discover" role="tabpanel" aria-labelledby="dsw-tab-discover" hidden={activeTab !== 'discover'} className="dsw-panel">
            {data ? <DiscoverView t={t} manager={data.manager} reload={reload} notify={notify} /> : null}
          </div>
        )}
        {visited.has('trash') && (
          <div id="dsw-panel-trash" role="tabpanel" aria-labelledby="dsw-tab-trash" hidden={activeTab !== 'trash'} className="dsw-panel">
            {data ? <TrashView t={t} trash={manager && manager.trash} reload={reload} notify={notify} /> : null}
          </div>
        )}
      </div>
    </div>
  )
}

function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh: MESSAGES.zh, en: MESSAGES.en }), 'skill-guide: browser dictionaries')
  const t = ctx.locale.bind(NS)
  ctx.slots.inject(MAIN_SLOT, () => ctx.slots.register({
    name: MAIN_SLOT,
    key: PANEL_ID,
    locale: NS,
  }, SkillWorkbenchPage))
  ctx.slots.inject(SIDEBAR_SLOT, () => ctx.slots.register({
    name: SIDEBAR_SLOT,
    id: PANEL_ID,
    order: 35,
    label: () => t('panelTitle'),
  }, SidebarGuideIcon))
}

module.exports = {
  inject: ['slots', 'locale', 'layout'],
  apply,
}
