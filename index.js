/**
 * Host half of the read-only Skill Guide bundle.
 *
 * The guide itself is packaged as local data (data/skills.json). This half owns
 * exactly one authenticated GET route and hands its disposer to Cordis, so
 * removing the bundle removes both the route and the browser panel.
 */
import { readFile } from 'node:fs/promises'
import * as explorerHost from './vendor/skill-explorer/lib/index.js'
import * as managerHost from './vendor/skills-manager/lib/index.js'

/** @type {readonly string[]} */
export const inject = ['webServer', 'skills', 'tools', 'sessions']

/** Stable id shared by the bundle row, sidebar entry, and main panel. */
export const PANEL_ID = 'skill-guide'

/** Same-origin endpoint read by the browser half. */
export const DATA_ROUTE = '/skill-guide/data.json'

const DATA_URL = new URL('./data/skills.json', import.meta.url)

/**
 * Upstream packages whose full management UIs and Host services are vendored
 * unmodified. The merged bundle mounts both Host halves on its own Cordis
 * context, so unloading this bundle also removes their routes and hooks.
 */
export const VENDORED = Object.freeze({
  explorer: { id: 'skill-explorer', package: '@linxin666/dsh-client-ui-skill-explorer', version: '0.4.45' },
  manager: { id: 'skills-manager', package: '@michengai/dsh-skills-manager', version: '1.5.30' },
})

async function readGuide() {
  const raw = await readFile(DATA_URL, 'utf8')
  const guide = JSON.parse(raw)
  if (guide === null || typeof guide !== 'object' || !Array.isArray(guide.skills) || !Array.isArray(guide.sources)) {
    throw new Error('skill-guide: data/skills.json does not contain skills[] and sources[]')
  }
  return raw
}

/**
 * Register the guide's read-only data route.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: DATA_ROUTE,
    auth: 'required',
    async resource(request) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
          status: 405,
          headers: {
            'allow': 'GET, HEAD',
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          },
        })
      }
      try {
        const body = await readGuide()
        return new Response(request.method === 'HEAD' ? null : body, {
          status: 200,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
          },
        })
      } catch (error) {
        ctx.logger?.warn?.('skill-guide: cannot read the local guide data: %s', error instanceof Error ? error.message : String(error))
        return new Response(JSON.stringify({ error: 'guide_data_unavailable' }), {
          status: 500,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          },
        })
      }
    },
  }), 'skill-guide: read-only data route')

  // Both upstream Host halves register their own routes, providers, and model
  // guards through ctx.effect, so they inherit our bundle's lifecycle.
  for (const [label, plugin] of [['manager', managerHost], ['explorer', explorerHost]]) {
    try {
      plugin.apply(ctx)
    } catch (error) {
      ctx.logger?.warn?.(`skill-guide: the vendored ${label} Host half failed to mount: ${error instanceof Error ? error.stack || error.message : String(error)}`)
    }
  }
}
