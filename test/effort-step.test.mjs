/**
 * Unit tests for reasoning-effort stepping and cycling.
 *
 * The branching that matters is at the ends of the ladder and when the current
 * level is unrecognised. Clamping is a deliberate choice over wrapping, so these
 * tests pin that choice: a regression to wrapping would silently turn reasoning
 * *off* when the user asked for more, because the level past the maximum is
 * usually `off`. `cycleEffort` is the separate, opt-in command that does wrap,
 * following the choices the model picker offers.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { cycleEffort, stepEffort } from '../src/client/effort-step.js'

/**
 * Build a Cordis-shaped client context around the given services.
 *
 * Cordis resolves a service through `ctx.get(name)`; reading it as a plain
 * property of the context throws unless the plugin declared it in `inject`.
 * This module's `inject` list is deliberately three services wide, so the
 * effort path must reach `sessions` and `modelDirectories` through `get`. A
 * bare `ctx.sessions` used to throw exactly here and made every effort
 * keypress report "this model has no reasoning effort levels"; the proxy below
 * fails the same way, so that regression cannot come back unnoticed.
 *
 * @param services - Services to expose through `get`.
 * @returns The context.
 */
function clientContext(services) {
  return new Proxy(
    { get: (name) => services[name] },
    {
      get(target, prop) {
        if (prop in target || typeof prop === 'symbol') return Reflect.get(target, prop)
        throw new Error(`cannot get property "${String(prop)}" without inject`)
      }
    }
  )
}

/**
 * Build a client context around one model's reasoning ladder.
 *
 * @param options - Ladder and selection.
 * @param options.efforts - Advertised levels, in escalation order.
 * @param options.defaultEffort - The model's own default level.
 * @param options.reasoningEffort - The session's currently selected level.
 * @param options.provider - Provider id; defaults to `p`.
 * @param options.pendingEffort - A selection already recorded as pending in the
 * directory store.
 * @param options.directorySelection - The selection exposed as the directory's
 * current choice for a new session that has not written a projection yet.
 * @param options.projectionAbsent - When true, the session has no model
 * selection projection yet.
 * @param options.noReasoning - When true, the model advertises no levels.
 * @returns The context plus a record of what `select` was called with.
 */
function contextFor(options = {}) {
  const calls = []
  const selection = {
    provider: options.provider ?? 'p',
    model: 'm',
    ...options.reasoningEffort === undefined ? {} : { reasoningEffort: options.reasoningEffort }
  }
  const model = {
    id: 'm',
    ...options.noReasoning === true
      ? {}
      : {
          reasoning: {
            efforts: (options.efforts ?? [{ id: 'low' }, { id: 'high' }]).map((level) => ({
              id: level.id,
              name: level.id.toUpperCase()
            })),
            ...options.defaultEffort === undefined ? {} : { defaultEffort: options.defaultEffort }
          }
        }
  }
  const directory = {
    load: async () => {},
    store: {
      getSnapshot: () => ({
        groups: [{ id: options.provider ?? 'p', models: [model] }],
        ...options.directorySelection === undefined
          ? {}
          : { current: options.directorySelection },
        ...options.pendingEffort === undefined
          ? {}
          : {
              pending: {
                provider: options.provider ?? 'p',
                model: 'm',
                reasoningEffort: options.pendingEffort
              }
            }
      })
    },
    select: async (next) => {
      calls.push(next)
      return { ok: true, value: undefined }
    }
  }
  const services = {
    sessions: {
      binding: () => options.projectionAbsent === true
        ? undefined
        : { session: { projections: { faceOf: () => ({ getSnapshot: () => ({ next: selection }) }) } } }
    },
    modelDirectories: { directoryFor: () => directory }
  }
  return { ctx: clientContext(services), calls }
}

describe('stepEffort', () => {
  it('raises one level', async () => {
    const { ctx, calls } = contextFor({ reasoningEffort: 'low' })
    assert.equal(await stepEffort(ctx, 's1', 1), 'HIGH')
    assert.deepEqual(calls, [{ provider: 'p', model: 'm', reasoningEffort: 'high' }])
  })

  it('lowers one level', async () => {
    const { ctx, calls } = contextFor({
      efforts: [{ id: 'low' }, { id: 'medium' }, { id: 'high' }],
      reasoningEffort: 'high'
    })
    assert.equal(await stepEffort(ctx, 's1', -1), 'MEDIUM')
    assert.equal(calls[0].reasoningEffort, 'medium')
  })

  it('clamps at the top instead of wrapping', async () => {
    const { ctx, calls } = contextFor({ reasoningEffort: 'high' })
    await assert.rejects(() => stepEffort(ctx, 's1', 1), (error) => {
      assert.equal(error.code, 'effort-at-top')
      return true
    })
    assert.deepEqual(calls, [], 'a clamped step must not write')
  })

  it('clamps at the bottom instead of wrapping', async () => {
    const { ctx, calls } = contextFor({ reasoningEffort: 'low' })
    await assert.rejects(() => stepEffort(ctx, 's1', -1), (error) => {
      assert.equal(error.code, 'effort-at-bottom')
      return true
    })
    assert.deepEqual(calls, [], 'a clamped step must not write')
  })

  it('treats an unrecognised level as below the first one when raising', async () => {
    // The selection rides the provider default, which is not an advertised id.
    const { ctx, calls } = contextFor({ reasoningEffort: 'provider-magic' })
    assert.equal(await stepEffort(ctx, 's1', 1), 'LOW')
    assert.equal(calls[0].reasoningEffort, 'low')
  })

  it('reports the bottom when lowering from an unrecognised level', async () => {
    const { ctx, calls } = contextFor({ reasoningEffort: 'provider-magic' })
    await assert.rejects(() => stepEffort(ctx, 's1', -1), (error) => {
      assert.equal(error.code, 'effort-at-bottom')
      return true
    })
    assert.deepEqual(calls, [])
  })

  it('uses the model default when the session has no explicit level', async () => {
    const { ctx, calls } = contextFor({ defaultEffort: 'low' })
    assert.equal(await stepEffort(ctx, 's1', 1), 'HIGH')
    assert.equal(calls[0].reasoningEffort, 'high')
  })

  it('refuses a model that advertises no levels', async () => {
    const { ctx, calls } = contextFor({ noReasoning: true })
    await assert.rejects(() => stepEffort(ctx, 's1', 1), /no reasoning effort levels/u)
    assert.deepEqual(calls, [])
  })

  it('refuses a level on a session with no model selection', async () => {
    const ctx = clientContext({
      sessions: { binding: () => ({ session: { projections: { faceOf: () => ({ getSnapshot: () => undefined }) } } }) },
      modelDirectories: { directoryFor: () => ({}) }
    })
    await assert.rejects(() => stepEffort(ctx, 's1', 1), /no model selection/u)
  })

  it('surfaces a rejected selection', async () => {
    const { ctx } = contextFor({ reasoningEffort: 'low' })
    ctx.get('modelDirectories').directoryFor = () => ({
      load: async () => {},
      store: { getSnapshot: () => ({ groups: [{ id: 'p', models: [{ id: 'm', reasoning: { efforts: [{ id: 'low', name: 'L' }, { id: 'high', name: 'H' }] } }] }] }) },
      select: async () => ({ ok: false, error: { code: 'session/model-unavailable', message: 'nope' } })
    })
    await assert.rejects(() => stepEffort(ctx, 's1', 1), /session\/model-unavailable: nope/u)
  })
})

describe('cycleEffort', () => {
  it('advances to the next advertised level', async () => {
    const { ctx, calls } = contextFor({
      efforts: [{ id: 'low' }, { id: 'medium' }, { id: 'high' }],
      defaultEffort: 'low',
      reasoningEffort: 'low'
    })
    assert.equal(await cycleEffort(ctx, 's1'), 'MEDIUM')
    assert.deepEqual(calls, [{ provider: 'p', model: 'm', reasoningEffort: 'medium' }])
  })

  it('wraps from the last level to the first', async () => {
    const { ctx, calls } = contextFor({ defaultEffort: 'low', reasoningEffort: 'high' })
    assert.equal(await cycleEffort(ctx, 's1'), 'LOW')
    assert.deepEqual(calls, [{ provider: 'p', model: 'm', reasoningEffort: 'low' }])
  })

  it('wraps to the provider-default choice when the model has no default', async () => {
    const { ctx, calls } = contextFor({ reasoningEffort: 'high' })
    assert.equal(await cycleEffort(ctx, 's1'), undefined)
    assert.deepEqual(calls, [{ provider: 'p', model: 'm' }])
  })

  it('leaves the provider-default choice for the first level', async () => {
    const { ctx, calls } = contextFor({})
    assert.equal(await cycleEffort(ctx, 's1'), 'LOW')
    assert.deepEqual(calls, [{ provider: 'p', model: 'm', reasoningEffort: 'low' }])
  })

  it('skips off on DeepSeek providers unless off is the default', async () => {
    const { ctx, calls } = contextFor({
      provider: 'deepseek-official',
      efforts: [{ id: 'off' }, { id: 'low' }, { id: 'high' }],
      defaultEffort: 'low',
      reasoningEffort: 'high'
    })
    assert.equal(await cycleEffort(ctx, 's1'), 'LOW')
    assert.equal(calls[0].reasoningEffort, 'low')
  })

  it('keeps off on DeepSeek providers when it is the model default', async () => {
    const { ctx, calls } = contextFor({
      provider: 'deepseek-account',
      efforts: [{ id: 'off' }, { id: 'low' }],
      defaultEffort: 'off',
      reasoningEffort: 'off'
    })
    assert.equal(await cycleEffort(ctx, 's1'), 'LOW')
    assert.equal(calls[0].reasoningEffort, 'low')
  })

  it('keeps off for providers whose picker does not hide it', async () => {
    const { ctx, calls } = contextFor({
      provider: 'openrouter',
      efforts: [{ id: 'off' }, { id: 'low' }, { id: 'high' }],
      defaultEffort: 'low',
      reasoningEffort: 'high'
    })
    assert.equal(await cycleEffort(ctx, 's1'), 'OFF')
    assert.equal(calls[0].reasoningEffort, 'off')
  })

  it('starts at the first choice from an unlisted level', async () => {
    const { ctx, calls } = contextFor({ defaultEffort: 'low', reasoningEffort: 'provider-magic' })
    assert.equal(await cycleEffort(ctx, 's1'), 'LOW')
    assert.equal(calls[0].reasoningEffort, 'low')
  })

  it('does not write when the model has fewer than two choices', async () => {
    const { ctx, calls } = contextFor({
      efforts: [{ id: 'high' }],
      defaultEffort: 'high',
      reasoningEffort: 'high'
    })
    assert.equal(await cycleEffort(ctx, 's1'), 'HIGH')
    assert.deepEqual(calls, [])
  })

  it('advances from a selection still pending in the directory', async () => {
    const { ctx, calls } = contextFor({
      efforts: [{ id: 'low' }, { id: 'medium' }, { id: 'high' }],
      defaultEffort: 'low',
      reasoningEffort: 'low',
      pendingEffort: 'high'
    })
    assert.equal(await cycleEffort(ctx, 's1'), 'LOW')
    assert.equal(calls[0].reasoningEffort, 'low')
  })

  it('refuses a model that advertises no levels', async () => {
    const { ctx, calls } = contextFor({ noReasoning: true })
    await assert.rejects(() => cycleEffort(ctx, 's1'), /no reasoning effort levels/u)
    assert.deepEqual(calls, [])
  })

  it('refuses a session with no model selection', async () => {
    const directory = {
      load: async () => {},
      store: { getSnapshot: () => ({ groups: [], current: null }) }
    }
    const ctx = clientContext({
      sessions: { binding: () => ({ session: { projections: { faceOf: () => ({ getSnapshot: () => undefined }) } } }) },
      modelDirectories: { directoryFor: () => directory }
    })
    await assert.rejects(() => cycleEffort(ctx, 's1'), /no model selection/u)
  })

  it('uses the directory current selection for a new session without a projection', async () => {
    const { ctx, calls } = contextFor({
      defaultEffort: 'low',
      reasoningEffort: 'high',
      projectionAbsent: true,
      directorySelection: { provider: 'p', model: 'm', reasoningEffort: 'high' }
    })
    assert.equal(await cycleEffort(ctx, 's1'), 'LOW')
    assert.deepEqual(calls, [{ provider: 'p', model: 'm', reasoningEffort: 'low' }])
  })
})
