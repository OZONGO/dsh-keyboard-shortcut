/**
 * @module dsh-keyboard-shortcut/prefs
 *
 * This plugin's own preferences.
 *
 * ## Why browser storage rather than the Host settings document
 *
 * DSH's usual home for a feature preference is the Host settings document,
 * reached through `ctx.configForms.get(entryId)`. That works when the owning
 * package has a Host row carrying a configuration schema, because the schema is
 * what the Host serves and what the settings mirror projects.
 *
 * This plugin's Host half is deliberately empty (`src/host/index.js`): every
 * behaviour here is a property of *this browser's* keyboard, and key bindings
 * themselves already live in device-local storage rather than the Host document
 * (`localStorage` on Web, Electron's `userData/keybindings.json` on Desktop).
 * Keeping the two switches beside the bindings they affect means one device's
 * choice cannot rewrite another's, and it keeps the Host half a true no-op.
 *
 * ## Consequences, stated plainly
 *
 * - The preference is **per device and per origin**, like the key bindings
 *   themselves. Opening the GUI from a different port or host is a different
 *   origin for Web storage.
 * - A profile reset that clears site data resets these switches to their
 *   defaults.
 *
 * Both switches default to *off*, so a fresh install changes nothing until the
 * user asks for it.
 */

/** Storage key, versioned so a future shape change cannot misread old data. */
export const STORAGE_KEY = 'dsh.keyboard-shortcut.v1'

/**
 * Preference shape and defaults.
 *
 * The two switches are booleans. `bindings` is the table of combinations this
 * plugin delivers itself because the shortcut registry refuses to store them —
 * see `bindings.js` for why such combinations exist at all. Adding a field is a
 * minor version change; changing a field's meaning requires a new
 * {@link STORAGE_KEY}.
 */
export const DEFAULTS = Object.freeze({
  /** Rotate the composer's Enter gestures. See `composer-keys.js`. */
  optimizeComposerKeys: false,
  /** Give Ctrl+/ to this plugin's Settings page. See `open-settings.js`. */
  takeOverShortcutKey: true,
  /**
   * Self-delivered bindings, keyed by command id.
   *
   * A value is `{code, modifiers}` for a bound command or `null` for one the
   * user deliberately unbound. An absent key means "use the declared default".
   */
  bindings: {}
})

/**
 * A minimal observable store.
 *
 * Deliberately not `@deepseek-ai/dsh-client-store`: this store is read through
 * React's `useSyncExternalStore` in the settings page and by plain key handlers
 * elsewhere, so all it needs is a stable snapshot identity plus subscribe.
 *
 * @typedef {object} PrefsStore
 * @property {() => object} getSnapshot - Current values. Identity is stable
 * until a change, as `useSyncExternalStore` requires.
 * @property {(listener: () => void) => () => void} subscribe - Observe changes.
 * @property {(key: string, value: boolean) => void} set - Write one switch.
 * @property {(event: StorageEvent) => void} adopt - Fold another tab's write.
 */

/**
 * Validate one stored binding.
 *
 * A malformed entry is dropped rather than repaired: a binding the user cannot
 * see is worse than a missing one, because it would silently claim a
 * combination.
 *
 * @param value - The stored value.
 * @returns A normalized `{code, modifiers}` entry, `null` for "unbound", or
 * `undefined` when the value is not a usable binding.
 */
function readBinding(value) {
  if (value === null) return null
  if (typeof value !== 'object' || Array.isArray(value)) return undefined
  if (typeof value.code !== 'string' || value.code === '') return undefined
  if (!Array.isArray(value.modifiers)) return undefined
  if (!value.modifiers.every((modifier) => typeof modifier === 'string' && modifier !== '')) return undefined
  return { code: value.code, modifiers: [...value.modifiers] }
}

/**
 * Read the stored binding table.
 *
 * @param raw - The stored value for `bindings`.
 * @returns A table of valid entries; invalid ones are dropped.
 */
export function readBindings(raw) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {}
  const bindings = {}
  for (const [id, value] of Object.entries(raw)) {
    const binding = readBinding(value)
    if (binding !== undefined) bindings[id] = binding
  }
  return bindings
}

/**
 * Read the stored document, falling back to defaults.
 *
 * A malformed or unreadable document is treated as "no stored document" rather
 * than as an error: a preference store must not be able to stop the GUI from
 * working.
 *
 * @param storage - A `Storage`-like object, or `undefined`.
 * @returns The resolved values.
 */
export function readPrefs(storage) {
  if (storage === undefined) return { ...DEFAULTS, bindings: {} }
  let raw
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return { ...DEFAULTS, bindings: {} }
  }
  if (raw === null) return { ...DEFAULTS, bindings: {} }

  try {
    const parsed = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { ...DEFAULTS, bindings: {} }
    }
    const resolved = { ...DEFAULTS, bindings: {} }
    for (const key of Object.keys(DEFAULTS)) {
      if (key === 'bindings') continue
      if (typeof parsed[key] === 'boolean') resolved[key] = parsed[key]
    }
    resolved.bindings = readBindings(parsed.bindings)
    return resolved
  } catch {
    return { ...DEFAULTS, bindings: {} }
  }
}

/**
 * Create the preference store.
 *
 * @param storage - A `Storage`-like object, or `undefined` when unavailable.
 * In that case the store still works, but values are process-local.
 * @returns A {@link PrefsStore}.
 */
export function createPrefs(storage) {
  let value = readPrefs(storage)
  const listeners = new Set()

  const publish = (next) => {
    value = next
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch (error) {
        console.error('[dsh-keyboard-shortcut] preference listener failed', error)
      }
    }
  }

  return {
    getSnapshot: () => value,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (key, next) => {
      if (!(key in DEFAULTS)) throw new Error(`unknown preference: ${key}`)
      if (value[key] === next) return
      const updated = { ...value, [key]: next }
      publish(updated)
      if (storage === undefined) return
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch (error) {
        // Storage can refuse writes (quota, privacy mode). The in-memory value
        // is already published, so the session keeps working; only durability
        // is lost.
        console.warn('[dsh-keyboard-shortcut] preference was not persisted', error)
      }
    },
    /**
     * Replace one self-delivered binding.
     *
     * Kept separate from {@link set} because a binding change publishes a fresh
     * `bindings` object: `useSyncExternalStore` compares snapshots by identity,
     * and mutating the nested table in place would leave the page showing the
     * binding it just replaced.
     *
     * @param id - Command id.
     * @param binding - A normalized binding, `null` to unbind, or `'reset'` to
     * drop the override.
     * @returns Nothing.
     */
    setBinding: (id, binding) => {
      const bindings = { ...value.bindings }
      if (binding === 'reset') delete bindings[id]
      else bindings[id] = binding
      const updated = { ...value, bindings }
      publish(updated)
      if (storage === undefined) return
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(updated))
      } catch (error) {
        console.warn('[dsh-keyboard-shortcut] binding was not persisted', error)
      }
    },
    adopt: (event) => {
      if (event.key !== STORAGE_KEY) return
      publish(readPrefs(storage))
    }
  }
}
