/**
 * @module dsh-keyboard-shortcut/slots
 *
 * Small, defensive readers over DSH's slot ledger.
 *
 * `ctx.slots.entries(key)` publishes the raw registrations of a slot: each entry
 * carries the registrant's own `id`, `order`, and `label`, plus whatever store
 * handle the registrant passed as `store`. Those are the only registration
 * fields DSH stores, so they are also the only handles an outside plugin has for
 * reaching a slot owner's internals.
 *
 * Every reader here returns `undefined` rather than throwing when the ledger is
 * shaped differently than expected. A plugin that reads another plugin's
 * registration must degrade to "feature unavailable", never to a broken GUI.
 *
 * The only owner internals this package reaches are the Settings shell's store
 * handle (through the `store` option of its `sidebar.settings` registration,
 * see `open-settings.js`) and its section labels. Icons are no longer read from
 * the DOM: DSH declares `settings.section.icon`, so the glyph is registered
 * instead of patched in.
 */

/**
 * Read one slot's entries.
 *
 * @param ctx - The client plugin context.
 * @param key - Slot key.
 * @returns The entries, or an empty array when the ledger is unavailable.
 */
export function entries(ctx, key) {
  try {
    const value = ctx.slots?.entries?.(key)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

/**
 * Find the registration of one section id.
 *
 * @param ctx - The client plugin context.
 * @param key - Slot key, for example `sidebar.settings`.
 * @param id - Section id to match. Omit to take the first entry.
 * @returns The matching entry, or `undefined`.
 */
export function findSectionEntry(ctx, key, id) {
  const all = entries(ctx, key)
  if (id === undefined) return all[0]
  return all.find((entry) => entry?.options?.id === id)
}

/**
 * Resolve a registration's label to plain text.
 *
 * A slot label may be a string or a thunk, and DSH re-reads thunks on every
 * projection so localized text follows the active language. Readers that need
 * text rather than a rendered element must do the same.
 *
 * @param label - The registration's label, or `undefined`.
 * @returns The current text, or an empty string.
 */
export function labelText(label) {
  try {
    const value = typeof label === 'function' ? label() : label
    return typeof value === 'string' ? value : ''
  } catch {
    return ''
  }
}
