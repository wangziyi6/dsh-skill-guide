import assert from 'node:assert/strict'
import { access, readFile, stat } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../', import.meta.url)
const read = (relative) => readFile(new URL(relative, root), 'utf8')

test('manifest is the v3 unified workbench with vendored Host services only', async () => {
  const pkg = JSON.parse(await read('package.json'))
  assert.equal(pkg.name, 'dsh-skill-guide')
  assert.equal(pkg.version, '1.0.0')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.engines.dsh, '^0.4.0-rc.2')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.equal(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-primitives'), false, 'v3 renders its own controls; no primitives dependency')
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./client'], './dist/client.js')
  for (const required of ['index.js', 'dist/client.js', 'data/skills.json', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json', 'icon.svg', 'docs/DATA.md', 'docs/WORKBENCH.md', 'THIRD_PARTY_NOTICES.md', 'vendor']) {
    assert.ok(pkg.files.includes(required) || pkg.files.includes('locale/*.json'), `packaged files should include ${required}`)
    await access(new URL(required, root))
  }
  assert.deepEqual(pkg.dependencies, { fflate: '0.8.3' })
  assert.deepEqual(pkg.bundledDependencies, ['fflate'])
  assert.equal(pkg.scripts.install, undefined)
  assert.equal(pkg.scripts.postinstall, undefined)
})

test('vendor trees keep upstream Host libraries and licenses; browser halves are no longer shipped', async () => {
  const explorer = JSON.parse(await read('vendor/skill-explorer/package.json'))
  const manager = JSON.parse(await read('vendor/skills-manager/package.json'))
  assert.equal(explorer.version, '0.4.45')
  assert.equal(explorer.license, 'BSD-3-Clause')
  assert.equal(manager.version, '1.5.30')
  assert.equal(manager.license, 'Apache-2.0')
  await access(new URL('vendor/skill-explorer/lib/index.js', root))
  await access(new URL('vendor/skills-manager/lib/index.js', root))
  const notices = await read('THIRD_PARTY_NOTICES.md')
  assert.match(notices, /BSD-3-Clause/)
  assert.match(notices, /Apache-2\.0/)
  assert.match(notices, /Host/)
  assert.match(notices, /browser UIs are not shipped/)
})

test('bundle patch still inserts exactly one row and the Host mounts both upstream services', async () => {
  const patch = await read('cordis.patch.yml')
  assert.match(patch, /^- insert:\n\s+- id: skill-guide\n\s+name: dsh-skill-guide\n?$/s)
  const host = await read('index.js')
  assert.match(host, /import \* as explorerHost from '\.\/vendor\/skill-explorer\/lib\/index\.js'/)
  assert.match(host, /import \* as managerHost from '\.\/vendor\/skills-manager\/lib\/index\.js'/)
  assert.match(host, /export const inject = \['webServer', 'skills', 'tools', 'sessions'\]/)
})

test('display metadata and original icon remain localized and self-contained', async () => {
  const zh = JSON.parse(await read('locale/zh.json'))
  const en = JSON.parse(await read('locale/en.json'))
  assert.equal(zh.meta.title, '技能工作台')
  assert.match(zh.meta.description, /ClawHub/)
  assert.match(zh.meta.description, /回收站/)
  assert.equal(en.meta.title, 'Skill workbench')
  assert.match(en.meta.description, /GitHub/)
  const icon = await read('icon.svg')
  assert.match(icon, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="36" height="36" viewBox="0 0 36 36"/)
  assert.doesNotMatch(icon, /<script|<style|<text|<image|foreignObject|onload=|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i)
  assert.ok((await stat(new URL('icon.svg', root))).size <= 256 * 1024)
})

test('v3 client is a single self-contained factory that talks to the vendored Host APIs', async () => {
  const output = await read('dist/client.js')
  let definition
  new Function('window', output)({ __ModuleLoader__: { load(value) { definition = value } } })
  assert.equal(definition.id, 'dsh-skill-guide')
  assert.equal(typeof definition.factory, 'function')
  assert.equal(definition.meta, undefined, 'no vendored browser factories are embedded anymore')
  assert.match(output, /api\/dsh-skill-explorer\/list/)
  assert.match(output, /api\/michengai\/dsh-skills-manager|dsh-skills-manager/)
  assert.match(output, /set-provider-enabled/)
  assert.match(output, /trash-restore/)
  assert.match(output, /trash-delete/)
  assert.match(output, /clawhub/)
  assert.match(output, /repositories\/add/)
})

test('our styles stay on DSH theme tokens with group tones and no literal UI colors', async () => {
  const source = await read('src/client.jsx')
  const cssBlocks = [...source.matchAll(/const (?:SHELL_)?CSS = `([\s\S]*?)`\n/g)].map((match) => match[1])
  assert.equal(cssBlocks.length, 1, 'one consolidated CSS block')
  const css = cssBlocks[0]
  assert.equal(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(css), false)
  assert.ok((css.match(/var\(--dsw-/g) || []).length > 80, 'styles should use the host token vocabulary')
  for (const tone of ['blue', 'violet', 'green', 'amber', 'ink', 'rose']) {
    assert.match(css, new RegExp(`\\.dsg-tone-${tone}\\s*\\{[^}]*--dsg-accent:`), `group tone ${tone} must map to a semantic token`)
  }
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/)
  assert.match(css, /@media \(max-width: 520px\)/)
  assert.match(css, /\.dsw-panel\[hidden\]\s*\{\s*display:\s*none;?\s*\}/, 'inactive workbench tabs must not be visible')
})
