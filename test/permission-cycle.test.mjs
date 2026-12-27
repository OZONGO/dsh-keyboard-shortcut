/**
 * Unit tests for permission-mode cycling.
 *
 * The properties worth pinning are that the cycle follows whatever the Host
 * advertises rather than a hardcoded triple, that a session sitting on an
 * unlisted value still advances instead of stalling, that protected presets
 * (`danger-full-access`, `auto`) are never switched to silently, and that a new
 * Host connection generation drops the cached catalog.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  cyclePermissionMode,
  createPermissionCatalog,
  isRiskyPermission,
  readPermissionMode
} from '../src/client/permission-cycle.js'

/**
 * Build a Remote namespace stub.
 *
 * @param options - Catalog contents and failure behaviour.
 * @param options.options - Advertised preset keys.
 * @param options.fail - When true, the read returns a Remote failure.
 * @returns The namespace plus call counters.
 */
function remoteStub({ options = ['read-only', 'workspace-write', 'danger-full-access'], fail = false } = {}) {
  const state = { reads: 0, listeners: [], unsubscribed: 0, options: [...options], fail }
  return {
    state,
    namespace: {
      catalog: async () => {
        state.reads += 1
        if (state.fail) return { ok: false, error: { code: 'x', message: 'y' } }
        return { ok: true, value: { options: state.options.map((value) => ({ value, name: value })) } }
      }
    },
    on(event, listener) {
      state.listeners.push({ event, listener })
      return () => {
        state.unsubscribed += 1
      }
    }
  }
}

/**
 * Build a context carrying a Remote namespace.
 *
 * DSH 0.4.0 registers the namespace under the colon-qualified Cordis service
 * name `remote:permissionPresets`. The old dotted alias is deliberately not
 * exposed here: this plugin supports the 0.4.x line only and has no dotted
 * fallback.
 *
 * @param remote - A stub from {@link remoteStub}.
 * @param extra - Additional services exposed through `ctx.get`.
 * @returns The context.
 */
function ctxWith(remote, extra = {}) {
  const services = {
    remote: { $on: remote.on },
    'remote:permissionPresets': remote.namespace,
    ...extra
  }
  return {
    get: (name) => services[name]
  }
}

/**
 * Build an observable connection-generation stub.
 *
 * @returns The generation service plus its listeners and unsubscribe counter.
 */
function generationStub() {
  const state = { listeners: [], unsubscribed: 0 }
  return {
    state,
    generation: {
      subscribe(listener) {
        state.listeners.push(listener)
        return () => {
          state.unsubscribed += 1
        }
      }
    },
    fire() {
      for (const listener of [...state.listeners]) listener()
    }
  }
}

/**
 * Build a session face with a current mode and a command recorder.
 *
 * @param current - The session's current preset key.
 * @param options - Command behaviour.
 * @returns The session plus the recorded command lines.
 */
function sessionWith(current, options = {}) {
  const commands = []
  return {
    commands,
    session: {
      projections: { faceOf: () => ({ getSnapshot: () => ({ currentValue: current }) }) },
      command: async (line) => {
        commands.push(line)
        return options.fail === true
          ? { ok: false, error: { code: 'session/writer-held', message: 'busy' } }
          : { ok: true, value: { matched: options.unmatched !== true } }
      }
    }
  }
}

/** Let the latest-wins catalog read settle. */
function settle() {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

describe('readPermissionMode', () => {
  it('reads the projection value', () => {
    const { session } = sessionWith('workspace-write')
    assert.equal(readPermissionMode(session), 'workspace-write')
  })

  it('reports undefined for an absent session', () => {
    assert.equal(readPermissionMode(undefined), undefined)
  })
})

describe('isRiskyPermission', () => {
  it('marks exactly the presets the picker risk-gates', () => {
    assert.equal(isRiskyPermission('danger-full-access'), true)
    assert.equal(isRiskyPermission('auto'), true)
    assert.equal(isRiskyPermission('workspace-write'), false)
    assert.equal(isRiskyPermission('read-only'), false)
    assert.equal(isRiskyPermission('custom'), false)
  })
})

describe('cyclePermissionMode', () => {
  it('advances to the next safe advertised mode', async () => {
    const remote = remoteStub()
    const catalog = createPermissionCatalog(ctxWith(remote))
    await catalog.load()
    const { session, commands } = sessionWith('read-only')
    const outcome = await cyclePermissionMode(ctxWith(remote), catalog, session)
    assert.equal(outcome.status, 'applied')
    assert.equal(outcome.option.value, 'workspace-write')
    assert.deepEqual(commands, ['/permission workspace-write'])
  })

  it('does not switch to danger-full-access and runs no command', async () => {
    const remote = remoteStub()
    const catalog = createPermissionCatalog(ctxWith(remote))
    await catalog.load()
    const { session, commands } = sessionWith('workspace-write')
    const outcome = await cyclePermissionMode(ctxWith(remote), catalog, session)
    assert.equal(outcome.status, 'risky')
    assert.equal(outcome.option.value, 'danger-full-access')
    assert.deepEqual(commands, [], 'a protected preset must not be applied by the shortcut')
    assert.equal(readPermissionMode(session), 'workspace-write', 'the current mode must stay unchanged')
  })

  it('does not switch to auto and runs no command', async () => {
    const remote = remoteStub({ options: ['read-only', 'auto'] })
    const catalog = createPermissionCatalog(ctxWith(remote))
    await catalog.load()
    const { session, commands } = sessionWith('read-only')
    const outcome = await cyclePermissionMode(ctxWith(remote), catalog, session)
    assert.equal(outcome.status, 'risky')
    assert.equal(outcome.option.value, 'auto')
    assert.deepEqual(commands, [])
  })

  it('keeps protected presets in the advertised catalog', async () => {
    const remote = remoteStub({ options: ['read-only', 'danger-full-access', 'auto'] })
    const catalog = createPermissionCatalog(ctxWith(remote))
    await catalog.load()
    assert.deepEqual(
      catalog.get().map((option) => option.value),
      ['read-only', 'danger-full-access', 'auto']
    )
  })

  it('allows leaving a protected mode for a safe one', async () => {
    const remote = remoteStub()
    const ctx = ctxWith(remote)
    const catalog = createPermissionCatalog(ctx)
    await catalog.load()
    const { session, commands } = sessionWith('danger-full-access')
    const outcome = await cyclePermissionMode(ctx, catalog, session)
    assert.equal(outcome.status, 'applied')
    assert.equal(outcome.option.value, 'read-only')
    assert.deepEqual(commands, ['/permission read-only'])
  })

  it('follows a Host that advertises a different set', async () => {
    // The point of reading the catalog: a deployment that renamed or added
    // presets must be followed, not overridden by a hardcoded triple.
    const remote = remoteStub({ options: ['locked-down', 'trusted', 'auto'] })
    const ctx = ctxWith(remote)
    const catalog = createPermissionCatalog(ctx)
    await catalog.load()
    const { session, commands } = sessionWith('trusted')
    const outcome = await cyclePermissionMode(ctx, catalog, session)
    assert.equal(outcome.status, 'risky')
    assert.equal(outcome.option.value, 'auto')
    assert.deepEqual(commands, [])

    const safe = remoteStub({ options: ['locked-down', 'trusted'] })
    const safeCtx = ctxWith(safe)
    const safeCatalog = createPermissionCatalog(safeCtx)
    await safeCatalog.load()
    const safeSession = sessionWith('trusted')
    const applied = await cyclePermissionMode(safeCtx, safeCatalog, safeSession.session)
    assert.equal(applied.status, 'applied')
    assert.equal(applied.option.value, 'locked-down')
    assert.deepEqual(safeSession.commands, ['/permission locked-down'])
  })

  it('advances from an unlisted current value to a safe first option', async () => {
    const remote = remoteStub()
    const ctx = ctxWith(remote)
    const catalog = createPermissionCatalog(ctx)
    await catalog.load()
    const { session, commands } = sessionWith('custom')
    const outcome = await cyclePermissionMode(ctx, catalog, session)
    assert.equal(outcome.status, 'applied')
    assert.equal(outcome.option.value, 'read-only')
    assert.deepEqual(commands, ['/permission read-only'])
  })

  it('blocks an unknown current value when the first option is protected', async () => {
    const remote = remoteStub({ options: ['danger-full-access', 'read-only'] })
    const ctx = ctxWith(remote)
    const catalog = createPermissionCatalog(ctx)
    await catalog.load()
    const { session, commands } = sessionWith('custom')
    const outcome = await cyclePermissionMode(ctx, catalog, session)
    assert.equal(outcome.status, 'risky')
    assert.equal(outcome.option.value, 'danger-full-access')
    assert.deepEqual(commands, [])
  })

  it('refuses an empty catalog rather than looping', async () => {
    const remote = remoteStub({ options: [] })
    const ctx = ctxWith(remote)
    const catalog = createPermissionCatalog(ctx)
    await catalog.load()
    const { session } = sessionWith('read-only')
    await assert.rejects(() => cyclePermissionMode(ctx, catalog, session), /no permission modes are available/u)
  })

  it('surfaces a rejected command', async () => {
    const remote = remoteStub()
    const ctx = ctxWith(remote)
    const catalog = createPermissionCatalog(ctx)
    await catalog.load()
    const { session } = sessionWith('read-only', { fail: true })
    await assert.rejects(() => cyclePermissionMode(ctx, catalog, session), /permission switch failed/u)
  })

  it('reports a deployment with no permission Remote', async () => {
    const catalog = createPermissionCatalog({ get: () => undefined })
    const { session } = sessionWith('read-only')
    await assert.rejects(
      () => cyclePermissionMode({ get: () => undefined }, catalog, session),
      /not available in this deployment/u
    )
  })
})

describe('createPermissionCatalog', () => {
  it('resolves the colon-qualified 0.4.0 service, not the removed dotted name', async () => {
    const remote = remoteStub()
    const legacy = {
      get: (name) =>
        name === 'remote'
          ? { permissionPresets: remote.namespace, $on: remote.on }
          : name === 'remote.permissionPresets'
            ? remote.namespace
            : undefined
    }
    const catalog = createPermissionCatalog(legacy)
    await catalog.load()
    assert.equal(catalog.get(), undefined, 'only remote:permissionPresets may satisfy the read')
    assert.match(String(catalog.failure()), /not available/u)
  })

  it('reads the catalog through the colon-qualified service name', async () => {
    const remote = remoteStub()
    const catalog = createPermissionCatalog(ctxWith(remote))
    await catalog.load()
    assert.equal(catalog.get().length, 3, 'the qualified service must yield the advertised modes')
    assert.equal(catalog.failure(), undefined)
  })

  it('subscribes before the first read, so an early invalidation is not lost', async () => {
    const remote = remoteStub()
    const order = []
    const originalCatalog = remote.namespace.catalog
    remote.namespace.catalog = async () => {
      order.push('read')
      return originalCatalog()
    }
    remote.on = (event, listener) => {
      order.push(`on:${event}`)
      return () => {}
    }
    createPermissionCatalog(ctxWith(remote))
    // `load()` is kicked off synchronously, but the subscription is registered
    // first, which is the property under test.
    assert.deepEqual(order[0], 'on:permission-presets/catalog-changed')
    assert.equal(order[1], 'read')
  })

  it('clears the cache and reloads when the connection generation changes', async () => {
    const remote = remoteStub({ options: ['read-only', 'workspace-write', 'danger-full-access'] })
    const generation = generationStub()
    const catalog = createPermissionCatalog(ctxWith(remote, { connection: { generation: generation.generation } }))
    await settle()
    assert.equal(catalog.get().length, 3)
    assert.equal(remote.state.reads, 1)

    remote.state.options = ['read-only']
    generation.fire()
    assert.equal(catalog.get(), undefined, 'a generation change drops the old catalog immediately')
    await settle()
    assert.deepEqual(
      catalog.get().map((option) => option.value),
      ['read-only']
    )
    assert.equal(remote.state.reads, 2)
    assert.equal(catalog.failure(), undefined)
  })

  it('resets a previous failure on a generation change', async () => {
    const remote = remoteStub({ fail: true })
    const generation = generationStub()
    const catalog = createPermissionCatalog(ctxWith(remote, { connection: { generation: generation.generation } }))
    await settle()
    assert.equal(catalog.get(), undefined)
    assert.match(String(catalog.failure()), /x: y/u)

    remote.state.fail = false
    remote.state.options = ['workspace-write']
    generation.fire()
    await settle()
    assert.equal(catalog.failure(), undefined, 'the old failure must not leak across generations')
    assert.deepEqual(
      catalog.get().map((option) => option.value),
      ['workspace-write']
    )
  })

  it('dispose unsubscribes from both the catalog event and the generation', async () => {
    const remote = remoteStub()
    const generation = generationStub()
    const catalog = createPermissionCatalog(ctxWith(remote, { connection: { generation: generation.generation } }))
    await settle()
    const before = remote.state.reads
    catalog.dispose()
    assert.equal(remote.state.unsubscribed, 1, 'the catalog-changed listener must be released')
    assert.equal(generation.state.unsubscribed, 1, 'the generation listener must be released')
    generation.fire()
    await settle()
    assert.equal(remote.state.reads, before, 'a disposed reader must not reload')
  })

  it('works without a connection service', async () => {
    const remote = remoteStub()
    const catalog = createPermissionCatalog(ctxWith(remote))
    await catalog.load()
    assert.equal(catalog.get().length, 3)
    catalog.dispose()
    assert.equal(remote.state.unsubscribed, 1)
  })

  it('reports a Remote failure without throwing', async () => {
    const remote = remoteStub({ fail: true })
    const catalog = createPermissionCatalog(ctxWith(remote))
    await catalog.load()
    assert.equal(catalog.get(), undefined)
    assert.match(String(catalog.failure()), /x: y/u)
  })

  it('never reads when the namespace is absent', async () => {
    const catalog = createPermissionCatalog({ get: () => undefined })
    await catalog.load()
    assert.equal(catalog.get(), undefined)
    assert.match(String(catalog.failure()), /not available/u)
  })
})
