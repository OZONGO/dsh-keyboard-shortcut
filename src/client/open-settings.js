/**
 * @module dsh-keyboard-shortcut/open-settings
 *
 * Opens this plugin's Settings page, and points <kbd>Ctrl</kbd>+<kbd>/</kbd> at it.
 *
 * ## Opening a specific Settings page
 *
 * DSH 0.4.0 provides the public `settingsNavigation` service: the Settings
 * shell registers it with `ctx.reflect.provide('settingsNavigation', …)`, and
 * its `open({ section })` method opens the dialog on a section id. That is the
 * only path this plugin uses. The older `sidebar.settings` store handle and the
 * DOM navigation-row click were private shapes, and this package supports the
 * 0.4.x line only, so both fallbacks are gone. When the Settings shell is not
 * mounted the service is absent and there is no page to open, so the attempt
 * returns `false` silently.
 *
 * ## Pointing Ctrl+/ here
 *
 * The built-in shortcut reference registers `shortcuts.open` with
 * <kbd>Ctrl</kbd>+<kbd>/</kbd> as its default on every device profile. Two
 * commands cannot both default to one combination — the registry rejects the
 * second registration — and a command's `resolve` is owned by whoever
 * registered it, so the built-in cannot be redirected in place.
 *
 * The supported way to move a binding is the preference layer, which is what
 * the shipped shortcut editor itself writes. This module therefore:
 *
 * 1. clears `shortcuts.open` with an explicit `null` override, then
 * 2. gives this plugin's command the same combination with an explicit
 *    override.
 *
 * Both steps are ordinary user-level overrides: they appear in the shortcut
 * reference as customised rows, and "Restore default" on either row undoes
 * them. The order matters — binding this plugin's command first would be
 * rejected as a conflict — and each step re-reads the revision the previous one
 * produced.
 *
 * DSH 0.4.0 lets an explicit override displace a default, so the built-in can
 * register *after* this plugin and still show a conflict row until it is
 * explicitly cleared. The reconciliation therefore waits until both commands
 * are in the catalog (returning `'not-registered'` while `shortcuts.open` is
 * missing instead of claiming the key early), and `apply` subscribes to
 * `ctx.shortcuts.catalog` so the late-registered built-in is cleared as soon as
 * it appears.
 *
 * Nothing is written when the user has already customised `shortcuts.open`
 * themselves, and nothing is written when the plugin's own preference switch is
 * off; turning that switch off restores the built-in binding.
 *
 * ## Ctrl+/ inside modals
 *
 * In DSH 0.4.0 the built-in reference closes itself when pressed inside the
 * shortcut reference modal (`modal === 'shortcuts'`). This plugin's open command
 * declares the same `modals: ['settings', 'shortcuts']` and mirrors that
 * behaviour: in the shortcut reference modal it closes the top reference panel
 * instead of opening Settings. The panel is found through the modal's
 * `data-shortcut-modal="shortcuts"` marker; a synthetic Escape keydown is
 * dispatched on `document`, which the modal layer's document listener handles,
 * and the panel's own close button is clicked if that dispatch was not
 * consumed. No runtime dependency is added for this.
 */

/** Section id this plugin registers on `settings.section`. */
export const SECTION_ID = 'keyboard-shortcut'

/** Command id for "open the keyboard shortcut settings". */
export const OPEN_COMMAND_ID = 'keyboard-shortcut.open'

/** The built-in shortcut-reference command this plugin displaces. */
const BUILTIN_COMMAND_ID = 'shortcuts.open'

/** The combination both commands want, expressed with `primary`. */
const SHORTCUT_BINDING = { code: 'Slash', modifiers: ['primary'] }

/** Marker DSH's shortcut-reference dialog carries for modal-scoped commands. */
const SHORTCUT_MODAL_SELECTOR = '[data-shortcut-modal="shortcuts"]'

/** Attempts allowed for one preference write before giving up. */
const WRITE_ATTEMPTS = 4

/**
 * Open the Settings panel on this plugin's page.
 *
 * @param ctx - The client plugin context.
 * @returns A promise resolving `true` when `settingsNavigation.open` was called
 * and `false` when the Settings shell (and therefore its navigation service) is
 * not mounted. Failure is silent by design: a shortcut that cannot reach its
 * target must not throw into the keyboard dispatcher.
 */
export async function openShortcutSection(ctx) {
  let navigation
  try {
    navigation = ctx.get?.('settingsNavigation')
  } catch {
    return false
  }
  if (typeof navigation?.open !== 'function') return false
  navigation.open({ section: SECTION_ID })
  return true
}

/**
 * Close the foreground shortcut-reference panel, if it is open.
 *
 * DSH's modal layer listens for Escape on `document` in the bubble phase and
 * closes the top registered modal. Dispatching a synthetic Escape keydown
 * therefore closes the panel through the same path the keyboard uses. If no
 * listener consumed it (or dispatch is unavailable), the reference panel's own
 * close button is clicked instead.
 *
 * @param doc - Document to search, defaulting to the global document.
 * @returns Whether a shortcut-reference panel was found and asked to close.
 */
export function closeShortcutReference(doc = typeof document === 'undefined' ? undefined : document) {
  if (doc === undefined || doc === null) return false
  let panel
  try {
    panel = doc.querySelector?.(SHORTCUT_MODAL_SELECTOR)
  } catch {
    panel = null
  }
  if (panel === null || panel === undefined) return false

  try {
    const Keyboard = doc.defaultView?.KeyboardEvent ?? globalThis.KeyboardEvent
    if (typeof Keyboard === 'function' && typeof doc.dispatchEvent === 'function') {
      const event = new Keyboard('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      // `dispatchEvent` returns false when a listener called preventDefault;
      // the modal layer does that when it consumes the Escape.
      if (doc.dispatchEvent(event) === false) return true
    }
  } catch {
    // Fall through to the panel's own close control.
  }

  try {
    const button = panel.querySelector?.('header button') ?? panel.querySelector?.('button')
    if (button !== null && button !== undefined && typeof button.click === 'function') {
      button.click()
      return true
    }
  } catch {
    // No usable close control; report that nothing was closed.
  }
  return false
}

/**
 * Read the shortcut catalog as a lookup by command id.
 *
 * @param ctx - The client plugin context.
 * @returns A map from command id to its projected row, or `undefined` when the
 * service is unavailable.
 */
function catalogById(ctx) {
  const rows = ctx.shortcuts?.catalog?.getSnapshot?.()
  if (!Array.isArray(rows)) return undefined
  return new Map(rows.map((row) => [row.id, row]))
}

/**
 * Test whether a row's effective binding is the combination this plugin wants.
 *
 * A two-key chord that merely contains Slash is not the wanted single-key
 * combination, so a row carrying `secondCode` is rejected here.
 *
 * @param row - A catalog row, or `undefined`.
 * @returns Whether the row is bound to primary+Slash with no second key.
 */
function isWantedBinding(row) {
  const binding = row?.binding
  if (binding === undefined || binding === null) return false
  if (binding.code !== 'Slash') return false
  if (binding.secondCode !== undefined) return false
  return (
    Array.isArray(binding.modifiers) &&
    binding.modifiers.length === 1 &&
    ['control', 'meta'].includes(binding.modifiers[0])
  )
}

/**
 * Apply one shortcut preference write, retrying a stale revision.
 *
 * @param ctx - The client plugin context.
 * @param edit - The `set` or `reset` operation.
 * @returns `'saved'`, or a classification describing why it did not save.
 */
async function writeShortcut(ctx, edit) {
  const shortcuts = ctx.shortcuts
  if (typeof shortcuts?.edit !== 'function') return 'unavailable'
  for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt += 1) {
    const snapshot = shortcuts.config.getSnapshot()
    if (snapshot.status === 'loading') {
      await new Promise((resolve) => setTimeout(resolve, 50))
      continue
    }
    if (snapshot.status === 'unreadable') return 'unreadable'
    const result = await shortcuts.edit(edit, snapshot.revision)
    if (result.status === 'saved') return 'saved'
    // `stale` means another writer moved the document; re-read and retry.
    if (result.status !== 'stale') return result.status
  }
  return 'stale'
}

/**
 * Reconcile Ctrl+/ with the plugin's preference.
 *
 * Idempotent, and safe to call on every preference change and on a timer: it
 * reads the effective bindings first and writes only what differs from the
 * wanted state.
 *
 * Outcomes:
 *
 * - `'done'` — the wanted state holds, with or without a write.
 * - `'skipped'` — the user has explicitly pinned the built-in command to this
 *   combination, so taking it would undo their decision.
 * - `'not-registered'` — this plugin, the catalog, or (while taking over) the
 *   built-in `shortcuts.open` is not in the catalog yet; the caller should
 *   retry rather than claim the combination before the built-in can be cleared.
 * - `'unavailable'` — the shortcut catalog is not readable yet.
 * - any other classification — a write was refused, and the caller should
 *   surface it.
 *
 * @param ctx - The client plugin context.
 * @param enabled - Whether this plugin should own Ctrl+/.
 * @returns The outcome classification.
 */
export async function reconcileShortcutKey(ctx, enabled) {
  const rows = catalogById(ctx)
  if (rows === undefined) return 'unavailable'
  const mine = rows.get(OPEN_COMMAND_ID)
  const builtin = rows.get(BUILTIN_COMMAND_ID)
  if (mine === undefined) return 'not-registered'

  const mineIsBound = isWantedBinding(mine)
  const builtinHolds = isWantedBinding(builtin)

  if (!enabled) {
    if (mine.modified !== true && builtin?.modified !== true) return 'done'
    // Release this plugin's claim first: restoring the built-in while the
    // combination is still held would be refused as a conflict.
    const released = await writeShortcut(ctx, { type: 'reset', id: OPEN_COMMAND_ID })
    if (released !== 'saved') return released
    if (builtin?.modified === true) {
      const restored = await writeShortcut(ctx, { type: 'reset', id: BUILTIN_COMMAND_ID })
      if (restored !== 'saved') return restored
    }
    return 'done'
  }

  // The built-in is registered by another plugin and may arrive after this one.
  // Claiming the key first would leave both commands holding it until the
  // built-in's explicit null override could be written, so wait for it.
  if (builtin === undefined) return 'not-registered'

  // Wanted state already holds, and nothing else is contesting the combination.
  if (mineIsBound && !builtinHolds) return 'done'

  // `modified` records that the stored document carries an override; it does not
  // say who wrote it. A *modified built-in that still holds this combination* is
  // one the user pinned there deliberately, so the takeover stands down. A
  // modified-but-unbound built-in is this plugin's own earlier step, and a
  // built-in the user moved *elsewhere* leaves this combination free, so both
  // continue.
  if (builtinHolds && builtin?.modified === true && !mineIsBound) return 'skipped'

  // Step 1 frees the combination; step 2 claims it. Reversing the order is
  // rejected as a conflict by the preference layer. An explicit override wins
  // over a default in 0.4.0, so this also clears a built-in that registered
  // after this plugin's claim.
  if (builtinHolds) {
    const cleared = await writeShortcut(ctx, { type: 'set', id: BUILTIN_COMMAND_ID, binding: null })
    if (cleared !== 'saved') return cleared
  }
  if (!mineIsBound) {
    const claimed = await writeShortcut(ctx, { type: 'set', id: OPEN_COMMAND_ID, binding: SHORTCUT_BINDING })
    if (claimed !== 'saved') return claimed
  }
  return 'done'
}

export { BUILTIN_COMMAND_ID, SHORTCUT_BINDING }
