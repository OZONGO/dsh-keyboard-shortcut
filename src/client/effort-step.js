/**
 * @module dsh-keyboard-shortcut/effort-step
 *
 * Steps or cycles a session's reasoning effort.
 *
 * ## Where the levels come from
 *
 * A model advertises its reasoning levels as an *array*
 * (`model.reasoning.efforts`), and that array order is the escalation order —
 * for the pi-ai adapter it is a subsequence of
 * `[off, minimal, low, medium, high, xhigh, max]`, filtered by which levels the
 * deployment declared for that model. Nothing downstream sorts or ranks it, and
 * DSH ships no notion of a numeric level or a step helper, so the array is the
 * only ordering that exists and stepping is this plugin's job.
 *
 * ## Reading and writing
 *
 * The selected model for a session is the `modelSelection` projection. The
 * richer surface — the catalog joined with the session's current selection —
 * is the shared per-session directory reached through
 * `ctx.get('modelDirectories')`, which is also the writer that keeps the
 * composer's model seat in sync. Using that shared directory rather than calling
 * the Remote directly means the shortcut and the on-screen picker can never
 * disagree.
 *
 * ## Clamping and cycling
 *
 * Steps clamp at both ends. Wrapping would be actively misleading at the top:
 * the next level past the maximum is usually `off`, so a wrap would silently
 * turn reasoning *off* when the user asked for more. The separate
 * {@link cycleEffort} command is the opt-in exception: it wraps, but only over
 * the choices the composer's effort picker actually offers (see
 * {@link OFF_HIDDEN_PROVIDERS}).
 */

/** Projection key carrying a session's model selection. */
const MODEL_SELECTION = 'modelSelection'

/**
 * Read a session's current model selection.
 *
 * `next` is the pending intent and `lastUsed` the last durable choice; `next`
 * wins so a rapid second keypress steps from what the first one asked for
 * rather than from the stale recorded value.
 *
 * @param ctx - The client plugin context.
 * @param sessionId - The session to read.
 * @returns The selection, or `undefined` when the session has none.
 */
export function readSelection(ctx, sessionId) {
  const binding = ctx.get('sessions')?.binding?.(sessionId)
  if (binding === undefined) return undefined
  const projection = binding.session.projections.faceOf(MODEL_SELECTION).getSnapshot()
  return projection?.next ?? projection?.lastUsed ?? undefined
}

/**
 * Resolve the reasoning levels a selection's model advertises.
 *
 * @param groups - Model catalog groups from the directory snapshot.
 * @param selection - The current model selection.
 * @returns The ordered levels and the model's default effort, or `undefined`
 * when the model exposes no reasoning control at all.
 */
function reasoningFor(groups, selection) {
  const model = groups
    .find((group) => group.id === selection.provider)
    ?.models.find((candidate) => candidate.id === selection.model)
  const reasoning = model?.reasoning
  if (reasoning === undefined || reasoning.efforts.length === 0) return undefined
  return reasoning
}

/**
 * Providers whose effort picker hides `off` unless it is the model default.
 *
 * DSH owns this rule in `ModelSelect.tsx` (`OFF_HIDDEN_PROVIDERS`) of
 * `@deepseek-ai/dsh-client-ui-model-selection`. The cycle command reads the
 * same directory as the picker, so it has to filter the same choices; if this
 * copy drifts, the shortcut can land on a level the picker deliberately omits.
 */
const OFF_HIDDEN_PROVIDERS = new Set(['deepseek-account', 'deepseek-official'])

/**
 * Build the ordered choices the composer's effort menu offers for a model.
 *
 * The picker prepends a provider-default choice (which selects without a
 * `reasoningEffort`) when the model has no `defaultEffort`, and for DeepSeek's
 * own providers it omits `off` unless that is the model's default. Both rules
 * are part of what makes the picker's list the source of truth for a cycle.
 *
 * @param provider - The selected model's provider id.
 * @param reasoning - The model's reasoning surface.
 * @returns Ordered choices; a missing `id` denotes the provider default.
 */
function effortChoices(provider, reasoning) {
  const offered = OFF_HIDDEN_PROVIDERS.has(provider)
    ? reasoning.efforts.filter((level) => level.id !== 'off' || level.id === reasoning.defaultEffort)
    : reasoning.efforts
  return [
    ...reasoning.defaultEffort === undefined ? [{ id: undefined }] : [],
    ...offered
  ]
}

/**
 * Move a session's reasoning effort by one level.
 *
 * @param ctx - The client plugin context. Must carry `sessions` and
 * `modelDirectories`.
 * @param sessionId - The session to change.
 * @param delta - `+1` for more effort, `-1` for less.
 * @returns The applied level's display name.
 * @throws When the session has no selection, the model advertises no levels, or
 * the Host rejects the change.
 */
export async function stepEffort(ctx, sessionId, delta) {
  const selection = readSelection(ctx, sessionId)
  if (selection === undefined) throw new Error('this session has no model selection yet')

  const directories = ctx.get('modelDirectories')
  if (directories === undefined) throw new Error('the model directory is not available in this deployment')
  const directory = directories.directoryFor(sessionId)
  await directory.load()
  const state = directory.store.getSnapshot()

  const reasoning = reasoningFor(state.groups ?? [], selection)
  if (reasoning === undefined) throw new Error('this model advertises no reasoning effort levels')

  const levels = reasoning.efforts
  const effective = selection.reasoningEffort ?? reasoning.defaultEffort
  const index = levels.findIndex((level) => level.id === effective)

  // An unrecognised level means the selection is riding the provider's own
  // default, which sits below the first advertised level. Increasing therefore
  // establishes a concrete level; decreasing is already as low as it goes.
  if (index === -1) {
    if (delta < 0) {
      const error = new Error('already at the lowest reasoning effort')
      error.code = 'effort-at-bottom'
      throw error
    }
  }

  const from = index === -1 ? -1 : index
  const to = Math.min(Math.max(from + delta, 0), levels.length - 1)
  if (to === index) {
    const limit = delta > 0 ? 'top' : 'bottom'
    const error = new Error(`already at the ${limit} reasoning effort`)
    error.code = limit === 'top' ? 'effort-at-top' : 'effort-at-bottom'
    throw error
  }

  const target = levels[to]
  if (target === undefined) throw new Error('this model advertises no reasoning effort levels')

  const result = await directory.select({
    provider: selection.provider,
    model: selection.model,
    reasoningEffort: target.id
  })
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return target.name
}

/**
 * Move a session's reasoning effort to the next choice the picker offers,
 * wrapping from the last choice to the first.
 *
 * A model with fewer than two choices is left alone. Unlike the step commands,
 * this command deliberately wraps; it is opt-in and walks the picker's own
 * choices so it never visits a hidden `off`.
 *
 * @param ctx - The client plugin context. Must carry `sessions` and
 * `modelDirectories`.
 * @param sessionId - The session to change.
 * @returns The applied level's display name, or `undefined` when the provider
 * default was restored.
 * @throws When the session has no selection, the model advertises no levels, or
 * the Host rejects the change.
 */
export async function cycleEffort(ctx, sessionId) {
  const directories = ctx.get('modelDirectories')
  if (directories === undefined) throw new Error('the model directory is not available in this deployment')
  const directory = directories.directoryFor(sessionId)
  await directory.load()
  const state = directory.store.getSnapshot()

  // `directory.select` records its pending selection synchronously, before the
  // projection event arrives. Prefer it so rapid presses advance from the
  // request already in flight instead of from the previous durable level. A
  // new Session can already show the catalog default in the composer before it
  // has written a modelSelection projection, so `state.current` is also a
  // valid source for the first press.
  const current = state.pending ?? state.current ?? readSelection(ctx, sessionId)
  if (current === undefined || current === null) throw new Error('this session has no model selection yet')
  const reasoning = reasoningFor(state.groups ?? [], current)
  if (reasoning === undefined) throw new Error('this model advertises no reasoning effort levels')

  const choices = effortChoices(current.provider, reasoning)
  if (choices.length < 2) return choices[0].name

  const effective = current.reasoningEffort ?? reasoning.defaultEffort
  const index = choices.findIndex((choice) => choice.id === effective)
  const target = choices[(index + 1) % choices.length]
  if (target === undefined) throw new Error('this model advertises no reasoning effort levels')

  const next = { provider: current.provider, model: current.model }
  if (target.id !== undefined) next.reasoningEffort = target.id
  const result = await directory.select(next)
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return target.id === undefined ? undefined : target.name
}

export { MODEL_SELECTION }
