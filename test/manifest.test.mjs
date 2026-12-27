/**
 * Reproduce `@deepseek-ai/dsh-client-modules` manifest validation for this
 * package, so a packaging mistake is caught before it is blamed on the live
 * Host graph.
 *
 * Reproduces the kernel's `resolveMeta()` checks — `dsh.client` field types,
 * `dsh.client.platform === 'web'`, `exports["./client"]` resolving to a string,
 * that file existing, and the served bundle being a ModuleLoader registration
 * under this package's name — and the requirement check `@deepseek-ai/dsh-app-boot`
 * applies before a bundle is admitted at all.
 */

import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Read and parse one JSON file.
 *
 * @param path - Absolute path.
 * @returns The parsed value.
 */
function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

/**
 * Resolve `exports["./client"]`, matching the kernel's accepted shapes.
 *
 * @param pkg - A parsed manifest.
 * @returns The relative client path, or `undefined`.
 */
function clientExportOf(pkg) {
  const client = pkg.exports?.['./client']
  if (typeof client === 'string') return client
  if (typeof client === 'object' && client !== null && typeof client.default === 'string') {
    return client.default
  }
  return undefined
}

describe('package manifest', () => {
  const pkg = readJson(join(root, 'package.json'))

  it('declares a web client half', () => {
    assert.equal(typeof pkg.dsh?.client?.platform, 'string')
    assert.equal(pkg.dsh.client.platform, 'web')
  })

  it('declares dsh.client fields of the types the kernel reads', () => {
    // `parseDshClient` rebuilds the object from exactly these four keys and
    // rejects a wrong type; an unknown key is silently dropped, so a typo here
    // would not fail loudly anywhere else.
    const client = pkg.dsh.client
    assert.ok(Array.isArray(client.inject), 'inject must be an array of package names')
    assert.ok(client.inject.every((value) => typeof value === 'string'))
    if ('external' in client) {
      assert.ok(Array.isArray(client.external) && client.external.every((value) => typeof value === 'string'))
    }
    if ('immediately' in client) assert.equal(typeof client.immediately, 'boolean')
  })

  it('declares the DSH releases it supports through engines.dsh', () => {
    // DSH evaluates `engines.dsh` and nothing else: a `dsh.compatibility` map is
    // not read by any 0.4.0 code path, and an absent `engines.dsh` means the
    // package asserts no requirement at all — any Host would mount it.
    //
    // This release supports the DSH 0.4.x line only and no longer carries a
    // 0.3.x compatibility fallback. The range must accept the running
    // 0.4.0-rc.1 (prereleases participate) and reject 0.3.x and 0.5.x. A caret
    // on 0.4 does both: `>=0.4.0-rc.1 <0.5.0` is the same range, because a
    // prerelease sorts below its release.
    assert.equal(typeof pkg.engines?.dsh, 'string')
    assert.equal(pkg.engines.dsh, '^0.4.0-rc.1')
    assert.equal(pkg.engines?.node, '^24.22.3 || >=26.13.1')
    assert.equal(Object.hasOwn(pkg.dsh, 'compatibility'), false, 'dsh.compatibility is not read by DSH')
  })

  it('carries the 0.4.0 plugin version in the manifest and lockfile root', () => {
    assert.equal(pkg.version, '0.4.0')
    const lock = readJson(join(root, 'package-lock.json'))
    assert.equal(lock.version, '0.4.0')
    assert.equal(lock.packages?.['']?.version, '0.4.0')
    assert.equal(lock.packages?.['']?.engines?.dsh, '^0.4.0-rc.1')
    assert.equal(lock.packages?.['']?.engines?.node, '^24.22.3 || >=26.13.1')
  })

  it('declares no @deepseek-ai/dsh peer, which would silently become the rule', () => {
    // `unmetRequirements` reads engines.dsh first and only falls back to dsh
    // peers when it is absent. A peer left behind would take over the moment the
    // engine range is removed, and it would be the wrong kind of declaration.
    for (const name of Object.keys(pkg.peerDependencies ?? {})) {
      assert.equal(
        name === '@deepseek-ai/dsh' || name.startsWith('@deepseek-ai/dsh-'),
        false,
        `${name} must not be a peer; engines.dsh owns the DSH requirement`
      )
    }
  })

  it('targets the React version the client module table provides', () => {
    // DSH 0.4.0 runs React 19.3.1 in the browser module table and no longer
    // supports React 18; the bundle marks react external, so this declaration is
    // the only place the expectation is written down.
    assert.equal(pkg.peerDependencies.react, '^19.3.1')
    assert.equal(pkg.devDependencies.react, '19.3.1')
    assert.equal(pkg.devDependencies['react-dom'], '^19.3.1')
  })

  it('resolves exports["./client"] to an existing bundle', () => {
    const relative = clientExportOf(pkg)
    assert.equal(typeof relative, 'string', 'exports["./client"] must resolve to a string')
    assert.equal(existsSync(join(root, relative)), true, `${relative} must exist`)
  })

  it('ships the bundle as a ModuleLoader registration under the package name', () => {
    const relative = clientExportOf(pkg)
    const source = readFileSync(join(root, relative), 'utf8')
    assert.match(source, /window\.__ModuleLoader__\.load\(/u)
    assert.match(source, new RegExp(`id: ${JSON.stringify(pkg.name)}`, 'u'))
    assert.match(source, /factory: \(require\) =>/u)
  })

  it('ships a Host entry that exports apply and name', () => {
    const source = readFileSync(join(root, pkg.main), 'utf8')
    assert.match(source, /export function apply/u)
    assert.match(source, /export const name = /u)
  })

  it('declares the bundle patch the Host reads', () => {
    const patch = pkg.dsh?.bundle?.patch
    assert.equal(typeof patch, 'string')
    assert.equal(existsSync(join(root, patch)), true, `${patch} must exist`)
  })

  it('names one bundle row whose module name is this package', () => {
    const patch = readFileSync(join(root, pkg.dsh.bundle.patch), 'utf8')
    assert.match(patch, /id: keyboard-shortcut/u)
    assert.match(patch, new RegExp(`name: '${pkg.name}'`, 'u'))
  })

  it('lists only files the package actually ships', () => {
    // The published `files` list must cover both halves plus the patch, or the
    // installed package silently loses its client bundle.
    for (const required of ['lib', 'cordis.patch.yml']) {
      assert.equal(pkg.files.includes(required), true, `files must include ${required}`)
    }
  })
})
