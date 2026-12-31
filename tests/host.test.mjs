import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import * as host from '../index.js'

const root = new URL('../', import.meta.url)
const packaged = JSON.parse(await readFile(new URL('data/skills.json', root), 'utf8'))

function harness() {
  const routes = []
  const effects = []
  const warnings = []
  const skills = {
    registerProvider() { return () => {} },
    async snapshot() { return { skills: [], complete: true } },
    async list() { return [] },
    async get() { return undefined },
  }
  const tools = { restrict() { return () => {} }, guard() { return () => {} } }
  const sessions = { list() { return [] } }
  const ctx = {
    logger: { warn: (...args) => warnings.push(args) },
    skills,
    tools,
    sessions,
    get(name) { return name === 'skills' ? skills : name === 'tools' ? tools : name === 'sessions' ? sessions : undefined },
    on() { return () => {} },
    inject() {},
    effect(fn, label) {
      const dispose = fn()
      effects.push({ label, dispose })
    },
    webServer: {
      register(route) {
        routes.push(route)
        return () => {
          const index = routes.indexOf(route)
          if (index !== -1) routes.splice(index, 1)
        }
      },
    },
  }
  return { ctx, routes, effects, warnings }
}

test('host exports one merged Cordis plugin with the union of its vendored service needs', () => {
  assert.equal(typeof host.apply, 'function')
  assert.deepEqual(host.inject, ['webServer', 'skills', 'tools', 'sessions'])
  assert.equal(host.PANEL_ID, 'skill-guide')
  assert.equal(host.DATA_ROUTE, '/skill-guide/data.json')
  assert.deepEqual(host.VENDORED.explorer, { id: 'skill-explorer', package: '@linxin666/dsh-client-ui-skill-explorer', version: '0.4.45' })
  assert.deepEqual(host.VENDORED.manager, { id: 'skills-manager', package: '@michengai/dsh-skills-manager', version: '1.5.30' })
})

test('apply registers its secure guide resource while mounting the vendored management routes under the same context', async () => {
  const { ctx, routes, effects, warnings } = harness()
  host.apply(ctx)
  const route = routes.find((candidate) => candidate.path === '/skill-guide/data.json')
  assert.ok(route, 'the guide route should be registered')
  const ownEffect = effects.find((entry) => entry.label === 'skill-guide: read-only data route')
  assert.ok(ownEffect, 'the guide route effect should be owned by this bundle')
  assert.equal(routes.length > 1, true, 'the vendored hosts should also register their API routes on apply')
  assert.deepEqual(warnings, [], 'vendored Host halves should mount without fallback warnings')
  assert.equal(route.kind, 'exact')
  assert.equal(route.path, '/skill-guide/data.json')
  assert.equal(route.auth, 'required')
  assert.equal(route.handler, undefined)
  assert.equal(typeof route.resource, 'function')

  const response = await route.resource(new Request(`http://127.0.0.1${route.path}`, { method: 'GET' }))
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8')
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(await response.json(), packaged)

  ownEffect.dispose()
  assert.equal(routes.includes(route), false)
  assert.equal((await route.resource(new Request(`http://127.0.0.1${route.path}`))).status, 200, 'route object itself stays pure; removal is owned by the registry')
  for (const effect of [...effects].reverse()) effect.dispose?.()
})

test('HEAD returns no body and unsupported methods return 405 with Allow', async () => {
  const { ctx, routes } = harness()
  host.apply(ctx)
  const route = routes.find((candidate) => candidate.path === '/skill-guide/data.json')
  assert.ok(route)
  const head = await route.resource(new Request(`http://127.0.0.1${route.path}`, { method: 'HEAD' }))
  assert.equal(head.status, 200)
  assert.equal(head.body, null)

  const post = await route.resource(new Request(`http://127.0.0.1${route.path}`, { method: 'POST', body: '{}' }))
  assert.equal(post.status, 405)
  assert.equal(post.headers.get('allow'), 'GET, HEAD')
  assert.deepEqual(await post.json(), { error: 'method_not_allowed' })
})

test('default export is absent so the Host loads the named Cordis form', () => {
  assert.equal(host.default, undefined)
})
