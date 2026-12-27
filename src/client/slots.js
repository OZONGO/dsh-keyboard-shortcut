/**
 * @module dsh-keyboard-shortcut/slots
 *
 * Small, defensive reader for slot labels.
 *
 * DSH 0.4.0 exposes the public `settingsNavigation.open({ section })` service
 * for opening the Settings dialog on a section, so this plugin no longer reads
 * the Settings shell's slot ledger or its private store handle. What remains
 * here is the label resolver the settings page uses for catalog and fixed rows
 * whose labels may be thunks that follow the active locale.
 *
 * Every reader here returns `undefined` rather than throwing when the ledger is
 * shaped differently than expected. A plugin that reads another plugin's
 * registration must degrade to "feature unavailable", never to a broken GUI.
 */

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
