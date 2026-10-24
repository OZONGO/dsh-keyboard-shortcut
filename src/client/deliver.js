/**
 * @module dsh-keyboard-shortcut/deliver
 *
 * Delivers the bindings the shortcut registry cannot hold.
 *
 * ## Why raw input
 *
 * `ctx.shortcuts.observeFixedInput(listener)` is the registry's own hook for
 * keys it does not route: the keyboard layer forwards every keydown to it,
 * whether or not a command was registered, and each listener may `consume()` the
 * event. The plugin already uses it for the page keys — codes the registry's
 * whitelist rejects outright — and the same path carries the combinations the
 * registry refuses *only* because this window is classified as a browser
 * (see `bindings.js`).
 *
 * ## Why not a second keydown listener
 *
 * The registry's own listener runs at window level, in the bubble phase, and the
 * plugin's observer runs before dispatch inside it. Going through
 * `observeFixedInput` therefore keeps this plugin's delivery in the same order
 * as every other shortcut, and it inherits the composition, dead-key and modal
 * bookkeeping the registry has already computed. A private listener would have
 * to reproduce all of it, and would fire on strokes a modal owns.
 *
 * ## What it refuses to do
 *
 * - A stroke another handler already consumed, or one the registry itself
 *   dispatched (`defaultPrevented`), is left alone.
 * - A stroke inside a terminal is left alone: a terminal owns its own keys.
 * - A stroke inside a modal is left alone unless the command opts into that
 *   modal, matching `regions`/`modals` semantics for registered commands.
 * - A combination the registry currently holds is not delivered here, so a
 *   press can never run an action twice.
 */

import { bindingKey, gestureKey } from './bindings.js'

/** Regions a command may run in, matching the registry's own vocabulary. */
const DEFAULT_REGIONS = ['page', 'editable']

/**
 * Build the lookup table from the commands that need self-delivery.
 *
 * @param entries - `{id, binding, regions?, modals?}` for each self-delivered
 * command.
 * @returns A map from gesture key to entry.
 */
export function buildDeliveryTable(entries) {
  const table = new Map()
  for (const entry of entries) {
    const key = bindingKey(entry.binding)
    if (key === '') continue
    table.set(key, entry)
  }
  return table
}

/**
 * Decide what one raw input should do.
 *
 * Extracted from the listener so the rules are testable without a DOM.
 *
 * @param input - The `observeFixedInput` payload.
 * @param table - A {@link buildDeliveryTable} result.
 * @returns The matching entry, or `undefined` when the stroke belongs to
 * someone else.
 */
export function matchDelivery(input, table) {
  if (input === undefined || input === null || input.type !== 'keydown') return undefined
  const { gesture, context } = input
  if (gesture === undefined || gesture.composing === true) return undefined
  if (gesture.defaultPrevented === true) return undefined
  if (gesture.repeat === true) return undefined
  const entry = table.get(gestureKey(gesture))
  if (entry === undefined) return undefined

  const region = context?.region ?? 'page'
  const regions = Array.isArray(entry.regions) ? entry.regions : DEFAULT_REGIONS
  if (!regions.includes(region)) return undefined

  const modal = context?.modal ?? null
  if (modal !== null) {
    const modals = Array.isArray(entry.modals) ? entry.modals : []
    if (!modals.includes(modal)) return undefined
  }
  return entry
}

/**
 * Install the self-delivery listener.
 *
 * @param shortcuts - The `shortcuts` service.
 * @param readTable - Reads the current table; called per stroke so a rebind
 * takes effect without reinstalling the listener.
 * @param run - Runs one command id; failures are reported by the caller.
 * @returns A disposer.
 */
export function installDelivery(shortcuts, readTable, run) {
  if (typeof shortcuts?.observeFixedInput !== 'function') return () => {}
  return shortcuts.observeFixedInput((input) => {
    const entry = matchDelivery(input, readTable())
    if (entry === undefined) return
    input.consume()
    run(entry.id)
  })
}
