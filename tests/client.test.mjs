import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Window } from 'happy-dom'

const require = createRequire(import.meta.url)
const root = new URL('../', import.meta.url)
const packaged = JSON.parse(await readFile(new URL('data/skills.json', root), 'utf8'))
const output = await readFile(new URL('dist/client.js', root), 'utf8')

const REQUIRED_SECTIONS = ['是干嘛的', '怎么用', '怎么设计的', '为什么这么设计']
const MANAGER = '/api/michengai/dsh-skills-manager'

function managerState(overrides = {}) {
  const globalEnabled = overrides.globalEnabled === undefined ? true : overrides.globalEnabled
  return {
    roots: [
      {
        key: 'dsh', label: 'DSH', mutable: true, toggleable: true, scope: 'user',
        skills: [
          { name: 'my-global-skill', description: 'A global file skill', path: 'C:/dsh/skills/my-global-skill/SKILL.md', enabled: globalEnabled, modelInvocable: globalEnabled, userInvocable: true },
          { name: 'architect', description: 'pstack sketch skill', enabled: true, modelInvocable: false, userInvocable: true },
        ],
      },
      { key: 'codex', label: 'Codex', mutable: false, toggleable: true, native: false, skills: [{ name: 'codex-skill', description: 'external skill', enabled: true }] },
      { key: 'office', label: '官方 Office', mutable: true, toggleable: true, skills: [{ name: 'office', description: 'bundled office', enabled: true }] },
    ],
    writeDestinations: [{ key: 'dsh', label: 'DSH', path: 'C:/dsh/skills', available: true }],
    trash: [{ id: 'trash-1', name: 'old-skill', deletedAt: '2026-12-30T10:00:00Z', root: { key: 'dsh', label: 'DSH' } }],
    summary: { total: 4, enabled: 4, disabled: 0, issues: 0 },
    ...overrides,
  }
}

function explorerList() {
  return {
    cwd: 'C:/proj', projectRoots: [], complete: true,
    groups: [
      { key: 'bundled', title: 'System bundled', skills: [{ name: 'office', description: 'bundled office', provider: 'dsh-office', fileState: 'virtual', modelInvocable: true, userInvocable: true }] },
      { key: 'runtime', title: 'Runtime', skills: [{ name: 'computer-use', description: 'provider rules', provider: 'dsh-cua', fileState: 'provider', modelInvocable: true, userInvocable: true }, { name: 'dsh-market-install-card', description: 'virtual market skill', provider: 'dsh-market', fileState: 'virtual', modelInvocable: true, userInvocable: false }] },
      { key: 'custom', title: 'Custom', skills: [{ name: 'only-explorer', description: 'custom dir skill', provider: 'filesystem', fileState: 'file', path: 'C:/custom/only-explorer/SKILL.md', modelInvocable: true }] },
    ],
  }
}

function harness(t) {
  const calls = []
  const state = { deleted: false, globalEnabled: true, computerUseEnabled: true, trash: [{ id: 'trash-1', name: 'old-skill', deletedAt: '2026-12-30T10:00:00Z', root: { key: 'dsh', label: 'DSH' } }] }
  const fetchMock = async (url, init = {}) => {
    const path = String(url).replace(/^https?:\/\/[^/]+/, '')
    const method = init.method || 'GET'
    let body
    try { body = init.body ? JSON.parse(init.body) : undefined } catch { body = undefined }
    calls.push({ path, method, body })
    const json = (data) => ({ ok: true, status: 200, text: async () => JSON.stringify(data) })
    if (path === '/skill-guide/data.json') return json(packaged)
    if (path === 'api/dsh-skill-explorer/list' || path.endsWith('/api/dsh-skill-explorer/list')) return json(explorerList())
    if (path === `${MANAGER}/state`) {
      const current = managerState({ trash: state.trash, globalEnabled: state.globalEnabled })
      if (state.deleted) current.roots = current.roots.map((root) => ({ ...root, skills: root.skills.filter((skill) => skill.name !== 'my-global-skill') }))
      return json({ ok: true, data: current })
    }
    if (path === `${MANAGER}/disable` && body.name === 'my-global-skill') { state.globalEnabled = false; return json({ ok: true, data: {} }) }
    if (path === `${MANAGER}/enable` && body.name === 'my-global-skill') { state.globalEnabled = true; return json({ ok: true, data: {} }) }
    if (path === 'api/dsh-skill-explorer/set-provider-enabled') { state.computerUseEnabled = body.enabled; return json({ ok: true, data: {} }) }
    if (path === 'api/dsh-skill-explorer/set-enabled') { state.onlyExplorerEnabled = body.enabled; return json({ ok: true, data: {} }) }
    if (path === `${MANAGER}/detail` && body.name === 'my-global-skill') return json({ ok: true, data: { root: 'dsh', name: body.name, description: 'A global file skill', body: '# Hello from SKILL.md', path: body.name, loadable: true, sourceReadOnly: false } })
    if (path === `${MANAGER}/delete` && body.name === 'my-global-skill') { state.deleted = true; return json({ ok: true, data: { id: 'trash-2', name: body.name } }) }
    if (path === `${MANAGER}/trash-restore`) { state.trash = state.trash.filter((entry) => entry.id !== body.id); return json({ ok: true, data: { id: body.id, name: 'old-skill' } }) }
    if (path === `${MANAGER}/trash-delete`) { state.trash = state.trash.filter((entry) => entry.id !== body.id); return json({ ok: true, data: { id: body.id, name: 'old-skill' } }) }
    if (path.startsWith(`${MANAGER}/clawhub/list`)) return json({ ok: true, data: { items: [{ owner: 'obra', slug: 'superpowers', name: 'superpowers', description: 'Engineering discipline', installs: 1200 }] } })
    if (path === `${MANAGER}/catalog/install`) return json({ ok: true, data: { name: body.name } })
    if (path === `${MANAGER}/repositories`) return json({ ok: true, data: [{ id: 'repo1', owner: 'l246804', name: 'dsh-pstack', skills: [{ path: 'skills/architect', name: 'architect', description: 'repo skill', valid: true }] }] })
    if (path === `${MANAGER}/repositories/install`) return json({ ok: true, data: { name: body.path } })
    throw new Error(`unexpected fetch ${method} ${path}`)
  }
  return { calls, state, fetchMock }
}

test('v3 client artifact is a single factory requiring only runtime React', () => {
  let definition
  new Function('window', output)({ __ModuleLoader__: { load(value) { definition = value } } })
  assert.equal(definition.id, 'dsh-skill-guide')
  const realReact = require('react')
  const asks = []
  const plugin = definition.factory((name) => { asks.push(name); if (name === 'react') return realReact; throw new Error(`unexpected require ${name}`) })
  assert.deepEqual(asks, ['react'])
  assert.deepEqual(plugin.inject, ['slots', 'locale', 'layout'])
  assert.equal(typeof plugin.apply, 'function')
})

test('one sidebar row hosts three tabs and the merged page wires both APIs', () => {
  let definition
  new Function('window', output)({ __ModuleLoader__: { load(value) { definition = value } } })
  const realReact = require('react')
  const plugin = definition.factory((name) => (name === 'react' ? realReact : require(name)))
  const registrations = []
  const dictionaries = new Map()
  const ctx = {
    effect(fn, label) { const dispose = fn(); return typeof dispose === 'function' ? dispose : () => {} },
    locale: {
      register(ns, dicts) { dictionaries.set(ns, dicts); return () => {} },
      bind(ns) { return (key, params) => {
        let value = dictionaries.get(ns)?.zh?.[key] ?? key
        if (params) value = value.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
        return value
      } },
    },
    slots: { inject(name, callback) { return callback() }, register(options, component) { registrations.push({ options, component }); return () => {} } },
  }
  plugin.apply(ctx)
  const main = registrations.find((entry) => entry.options.name === 'main')
  const sidebars = registrations.filter((entry) => entry.options.name === 'sidebar.panellist')
  assert.equal(sidebars.length, 1)
  assert.equal(main.options.key, 'skill-guide')
  assert.equal(main.options.locale, 'skillGuide')
  assert.equal(sidebars[0].options.id, 'skill-guide')
  assert.equal(sidebars[0].options.order, 35)
  assert.equal(sidebars[0].options.label(), '技能工作台')
  assert.ok(dictionaries.has('skillGuide'))
  assert.equal(dictionaries.get('skillGuide').zh.tabTrash, '回收站')
})

test('manage view groups every source, toggles through the right API, and opens the four-part guide', async () => {
  const window = new Window({ url: 'http://127.0.0.1/skill-workbench' })
  const globals = {
    window, document: window.document, navigator: window.navigator,
    HTMLElement: window.HTMLElement, HTMLInputElement: window.HTMLInputElement,
    Node: window.Node, Event: window.Event, MouseEvent: window.MouseEvent,
    KeyboardEvent: window.KeyboardEvent, InputEvent: window.InputEvent,
    CustomEvent: window.CustomEvent, MutationObserver: window.MutationObserver,
    getComputedStyle: window.getComputedStyle.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  }
  const previous = new Map()
  for (const [key, value] of Object.entries(globals)) {
    previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  window.localStorage.setItem('dsh-web-ui-telemetry-opt-out', '1')
  const { calls, state, fetchMock } = harness()
  const previousFetch = globalThis.fetch
  globalThis.fetch = fetchMock
  let definition
  window.__ModuleLoader__ = { load(value) { definition = value } }
  new Function('window', output)(window)
  const plugin = definition.factory((name) => (name === 'react' ? require('react') : require(name)))
  const registrations = []
  const dictionaries = new Map()
  const ctx = {
    effect(fn) { return fn() },
    locale: {
      register(ns, dicts) { dictionaries.set(ns, dicts); return () => {} },
      bind(ns) { return (key, params) => {
        let value = dictionaries.get(ns)?.zh?.[key] ?? key
        if (params) value = value.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
        return value
      } },
    },
    slots: { inject(name, callback) { return callback() }, register(options, component) { registrations.push({ options, component }); return () => {} } },
  }
  plugin.apply(ctx)
  const page = registrations.find((entry) => entry.options.name === 'main').component
  const t = ctx.locale.bind('skillGuide')
  const React = require('react')
  const { act } = React
  const { createRoot } = await import('react-dom/client')
  const container = window.document.createElement('div')
  window.document.body.appendChild(container)
  let rootInstance = createRoot(container)
  const settle = async (rounds = 4) => {
    for (let index = 0; index < rounds; index += 1) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)) })
  }
  const cards = () => [...container.querySelectorAll('.dwm-card')]
  const cardBy = (name) => container.querySelector(`[data-skill="${name}"]`)
  const click = async (element) => { assert.ok(element, 'expected element to click'); await act(async () => { element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })) }); await settle(3) }
  try {
    await act(async () => { rootInstance.render(React.createElement(page, { t })) })
    await settle(6)
    assert.equal(cards().length, 7)
    const groups = [...container.querySelectorAll('.dsw-group')].map((group) => ({ id: group.getAttribute('data-group'), count: group.querySelectorAll('.dwm-card').length }))
    assert.deepEqual(groups, [
      { id: 'global', count: 2 },
    { id: 'registry', count: 3 },
      { id: 'external', count: 1 },
      { id: 'custom', count: 1 },
    ])
    // Guide titles on curated skills; file path on non-repo skills.
    assert.equal(cardBy('architect').querySelector('.dwm-card-title').textContent, '架构草图')
    assert.match(cardBy('my-global-skill').querySelector('.dwm-card-meta').textContent, /SKILL\.md/)
    assert.match(cardBy('computer-use').querySelector('.dwm-card-meta').textContent, /GitHub · deepseek-harness/)
    // Toggle a manager file skill → POST /disable, then state refetch flips the switch.
    await click(cardBy('my-global-skill').querySelector('[role="switch"]'))
    assert.ok(calls.some((call) => call.path === `${MANAGER}/disable` && call.body.root === 'dsh' && call.body.name === 'my-global-skill'))
    assert.equal(cardBy('my-global-skill').querySelector('[role="switch"]').getAttribute('aria-checked'), 'false')
    // Toggle an explorer provider skill → provider toggle endpoint.
    await click(cardBy('computer-use').querySelector('[role="switch"]'))
    assert.ok(calls.some((call) => call.path === 'api/dsh-skill-explorer/set-provider-enabled' && call.body.name === 'computer-use' && call.body.enabled === false))
    // Virtual runtime skills have no switch.
    assert.equal(cardBy('dsh-market-install-card').querySelector('[role="switch"]'), null)
    // Search filter.
    const input = container.querySelector('.dsw-searchbox input')
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
    await act(async () => { setter.call(input, 'architect'); input.dispatchEvent(new window.Event('input', { bubbles: true })) }); await settle(2)
    assert.deepEqual(cards().map((card) => card.getAttribute('data-skill')), ['architect'])
    await act(async () => { setter.call(input, ''); input.dispatchEvent(new window.Event('input', { bubbles: true })) }); await settle(2)
    assert.equal(cards().length, 7)

    // Detail: guide chapters + repo link for a curated skill.
    await click(cardBy('architect').querySelector('.dwm-card-link'))
    const detail = container.querySelector('[data-detail="architect"]')
    assert.ok(detail)
    assert.deepEqual([...detail.querySelectorAll('.dsw-chapter h3')].map((node) => node.textContent), REQUIRED_SECTIONS)
    const repoLink = [...detail.querySelectorAll('a.dsw-link-btn')].find((link) => link.href.includes('github.com/l246804/dsh-pstack'))
    assert.ok(repoLink, 'curated skill should link to its source repository')
    await click(container.querySelector('.dsw-back-btn'))
    assert.equal(cards().length, 7)

    // Detail: non-guide file skill falls back to live body and shows its path.
    await click(cardBy('my-global-skill').querySelector('.dwm-card-link'))
    const liveDetail = container.querySelector('[data-detail="my-global-skill"]')
    assert.match(liveDetail.textContent, /该技能暂无中文导览/)
    assert.ok(calls.some((call) => call.path === `${MANAGER}/detail` && call.body.name === 'my-global-skill'))
    assert.match(liveDetail.textContent, /Hello from SKILL\.md/)
    // Delete from the detail header → confirm → /delete → back to list without the skill.
    await click([...liveDetail.querySelectorAll('button')].find((button) => button.textContent.trim() === '删除'))
    assert.ok(container.querySelector('.dsw-modal'))
    await click([...container.querySelectorAll('.dsw-modal button')].find((button) => button.textContent === '移入回收站'))
    await settle(4)
    assert.equal(state.deleted, true)
    assert.equal(cards().length, 6)
    assert.equal(cardBy('my-global-skill'), null)

    // Trash tab: restore and purge through confirm.
    await click(container.querySelector('[data-workbench-tab="trash"]'))
    await settle(3)
    const trashRows = () => [...container.querySelectorAll('.dwt-row')]
    assert.equal(trashRows().length, 1)
    await click(trashRows()[0].querySelector('.dsw-btn-secondary'))
    assert.ok(calls.some((call) => call.path === `${MANAGER}/trash-restore` && call.body.id === 'trash-1'))
    await click(container.querySelector('[data-workbench-tab="manage"]'))
    await settle(2)
    await click(container.querySelector('[data-workbench-tab="trash"]'))
    await settle(3)
    assert.equal(trashRows().length, 0, 'state after restore should have no trash entries left')

    // Discover: ClawHub list renders and installs through the destination dialog.
    await click(container.querySelector('[data-workbench-tab="discover"]'))
    await settle(4)
    assert.ok(calls.some((call) => call.path.startsWith(`${MANAGER}/clawhub/list`)))
    const clawhubCard = container.querySelector('[data-catalog="clawhub"]')
    assert.equal(clawhubCard.getAttribute('data-name'), 'superpowers')
    await click(clawhubCard.querySelector('.dsw-btn'))
    assert.ok(container.querySelector('.dsw-dest'))
    await click(container.querySelector('.dsw-dest'))
    assert.ok(calls.some((call) => call.path === `${MANAGER}/catalog/install` && call.body.root === 'dsh' && call.body.slug === 'superpowers'))

    // GitHub tab renders subscribed repos and installs a repo skill.
    await click(container.querySelector('[data-discover-tab="github"]'))
    await settle(3)
    assert.ok(calls.some((call) => call.path === `${MANAGER}/repositories`))
    const repoSkillInstall = [...container.querySelectorAll('.dwd-repo-skill .dsw-btn')][0]
    await click(repoSkillInstall)
    await click(container.querySelector('.dsw-dest'))
    assert.ok(calls.some((call) => call.path === `${MANAGER}/repositories/install` && call.body.id === 'repo1' && call.body.root === 'dsh'))
    assert.deepEqual([container.querySelector('[data-workbench-tab="trash"] .dsw-tab-badge')?.textContent ?? null], [null])
  } finally {
    try { await act(async () => { rootInstance.unmount() }) } catch {}
    container.remove()
    globalThis.fetch = previousFetch
    globalThis.IS_REACT_ACT_ENVIRONMENT = false
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
    await window.happyDOM.close()
  }
})
