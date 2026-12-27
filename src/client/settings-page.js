/**
 * @module dsh-keyboard-shortcut/settings-page
 *
 * The Keyboard Shortcuts settings page.
 *
 * ## Two tables, two owners
 *
 * The page lists *this plugin's* commands as editable rows and every other
 * registered command — plus DSH 0.4.0's fixed actions from
 * `ctx.shortcuts.fixedCatalog` — as read-only reference rows. Editing is
 * confined to this plugin's own commands because a binding belongs to whoever
 * registered the command: rewriting another plugin's binding behind its back
 * would leave that plugin's own settings page displaying a value its owner
 * never chose. The reference table exists so the page still answers "what is
 * this key already doing?", which is the question that makes a conflict
 * understandable. Fixed rows also supply their labels to the conflict resolver,
 * so a conflict against `fixed.slash` or `fontSize.increase` reads as a command
 * name rather than a raw id.
 *
 * Both tables read the registry's observables: `ctx.shortcuts.catalog` and
 * `ctx.shortcuts.fixedCatalog`, the same sources the shipped shortcut editor
 * uses, so the page cannot drift from the real bindings.
 *
 * ## Recording
 *
 * A row enters recording from its Change control or by clicking the row, then
 * captures the first combination the user presses. While recording, the
 * recorder asks the shortcut service to suspend its own interception
 * (`ctx.shortcuts.recording(true)`) — without that, on Desktop the native
 * keyboard bridge would swallow the very stroke being recorded.
 *
 * On Web and Linux a combination is a single non-modifier key with at least one
 * modifier; it saves on keydown, as before. On Desktop Windows and macOS the
 * registry admits a bare key and one or two distinct non-modifier keys with
 * 0–4 modifiers, so the recorder tracks keydown/keyup: two keys pressed while
 * the first is still held form a chord, releasing the first-pressed
 * non-modifier key commits the current combination, and a third non-modifier
 * key is refused with `row.tooManyKeys`. A sequential press (release the first
 * key before pressing the next) commits the single key on that first release.
 * Escape cancels; Tab or moving focus outside the row leaves the recorder.
 * Auto-repeat is ignored and modifier-only presses never commit.
 *
 * ## Search and the reference disclosure
 *
 * The application shortcut reference is long and read-only, so it starts
 * collapsed behind a disclosure. The search field filters every list at once
 * (owned, fixed and foreign) by label, key and alias, and opens the reference
 * while a query is active so a match is never hidden behind the disclosure.
 *
 * ## Styling
 *
 * The page follows the shipped General settings page: an 18px page title, 13px
 * group headings, and one rounded card per group, with a hairline divider
 * between rows. Every colour comes from the shared theme tokens, so the page
 * follows light, dark, and every skin without plugin-specific overrides.
 */

import { createElement as h, useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { labelText } from './slots.js'
import { retainStylesheet } from './styles.js'

/** Plugin id, used as the style tag identity. */
const STYLE_TAG = 'dsh-keyboard-shortcut/settings-page.css'

/** Source path recorded on the style element, following DSH's own convention. */
const STYLE_PATH = 'src/client/settings-page.js'

/** Class names, hashed the way DSH's CSS Modules are. */
const CSS = {
  root: 'dshKbd_root',
  header: 'dshKbd_header',
  titleRow: 'dshKbd_titleRow',
  title: 'dshKbd_title',
  intro: 'dshKbd_intro',
  modified: 'dshKbd_modified',
  search: 'dshKbd_search',
  searchIcon: 'dshKbd_searchIcon',
  searchInput: 'dshKbd_searchInput',
  searchClear: 'dshKbd_searchClear',
  searchSummary: 'dshKbd_searchSummary',
  section: 'dshKbd_section',
  sectionHead: 'dshKbd_sectionHead',
  sectionTitle: 'dshKbd_sectionTitle',
  count: 'dshKbd_count',
  sectionText: 'dshKbd_sectionText',
  note: 'dshKbd_note',
  disclosure: 'dshKbd_disclosure',
  disclosureOpen: 'dshKbd_disclosureOpen',
  card: 'dshKbd_card',
  row: 'dshKbd_row',
  rowRecording: 'dshKbd_rowRecording',
  rowButton: 'dshKbd_rowButton',
  rowText: 'dshKbd_rowText',
  rowTitle: 'dshKbd_rowTitle',
  rowHint: 'dshKbd_rowHint',
  rowHintError: 'dshKbd_rowHintError',
  rowHintOk: 'dshKbd_rowHintOk',
  control: 'dshKbd_control',
  keys: 'dshKbd_keys',
  key: 'dshKbd_key',
  separator: 'dshKbd_separator',
  button: 'dshKbd_button',
  buttonQuiet: 'dshKbd_buttonQuiet',
  recording: 'dshKbd_recording',
  empty: 'dshKbd_empty',
  switchRow: 'dshKbd_switchRow',
  switchTrack: 'dshKbd_switchTrack',
  switchKnob: 'dshKbd_switchKnob',
  switchOn: 'dshKbd_switchOn'
}

const STYLESHEET = `
.${CSS.root}{display:flex;flex-direction:column;gap:24px;min-width:0;padding:0 0 8px;color:var(--dsw-alias-label-primary)}
.${CSS.header}{display:flex;flex-direction:column;gap:4px;min-width:0}
.${CSS.titleRow}{display:flex;align-items:baseline;justify-content:space-between;gap:12px;min-width:0}
.${CSS.title}{margin:0;font-size:18px;line-height:28px;font-weight:500}
.${CSS.intro}{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.${CSS.modified}{flex:none;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;white-space:nowrap}
.${CSS.search}{box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;height:36px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-module-platform)}
.${CSS.search}:focus-within{border-color:var(--dsw-alias-state-business-primary);box-shadow:0 0 0 1px var(--dsw-alias-state-business-primary)}
.${CSS.searchIcon}{flex:none;color:var(--dsw-alias-label-tertiary)}
.${CSS.searchInput}{flex:1;min-width:0;padding:0;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px}
.${CSS.searchInput}::placeholder{color:var(--dsw-alias-label-tertiary);opacity:1}
.${CSS.searchInput}::-webkit-search-cancel-button{-webkit-appearance:none;display:none}
.${CSS.searchClear}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:18px;height:18px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.${CSS.searchClear}:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.${CSS.searchSummary}{margin:-12px 0 0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.${CSS.section}{display:flex;flex-direction:column;gap:8px;min-width:0}
.${CSS.sectionHead}{display:flex;align-items:center;gap:8px;min-width:0}
.${CSS.sectionTitle}{margin:0;color:var(--dsw-alias-label-primary);font-size:13px;line-height:22px;font-weight:500}
.${CSS.count}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:18px;font-variant-numeric:tabular-nums}
.${CSS.sectionText}{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.${CSS.note}{margin:0;padding:6px 10px;border-radius:8px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
.${CSS.disclosure}{display:inline-flex;align-items:center;gap:4px;margin-left:auto;padding:2px 4px;border:0;border-radius:4px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap}
.${CSS.disclosure}:hover{color:var(--dsw-alias-label-primary)}
.${CSS.disclosure} svg{transition:transform .12s ease}
.${CSS.disclosureOpen} svg{transform:rotate(180deg)}
.${CSS.card}{box-sizing:border-box;min-width:0;padding:0 16px;border:.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l2));border-radius:var(--dsw-radius-xl);background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-module-platform))}
.${CSS.card}[hidden]{display:none}
.${CSS.row}{position:relative;box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:56px;padding:12px 0}
.${CSS.row} + .${CSS.row}{border-top:.5px solid var(--dsw-alias-border-l2)}
.${CSS.rowRecording}{border-radius:var(--dsw-radius-md)}
.${CSS.rowButton}{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer}
.${CSS.rowButton}:disabled{cursor:default}
@media (hover:hover){.${CSS.row}:has(.${CSS.rowButton}:not(:disabled):hover){background:var(--dsw-alias-interactive-bg-hover)}}
.${CSS.rowButton}:focus-visible{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-1px}
.${CSS.rowText}{position:relative;z-index:1;display:flex;flex-direction:column;gap:2px;flex:1;min-width:0;pointer-events:none}
.${CSS.rowTitle}{color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${CSS.rowHint}{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.${CSS.rowHintError}{color:var(--dsw-alias-state-error-primary)}
.${CSS.rowHintOk}{color:var(--dsw-alias-state-success-secondary)}
.${CSS.control}{position:relative;z-index:2;display:flex;align-items:center;gap:4px;flex:none;pointer-events:none}
.${CSS.control} button{pointer-events:auto}
.${CSS.keys}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;height:26px;border-radius:10px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);padding:0 10px;font-size:12px;line-height:18px;font-variant-numeric:tabular-nums;white-space:nowrap}
.${CSS.key}{font-family:inherit}
.${CSS.separator}{font:inherit;color:var(--dsw-alias-label-tertiary)}
.${CSS.button}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);border:none;cursor:pointer;font:inherit;font-size:12px;line-height:18px;height:28px;padding:0 10px;white-space:nowrap}
.${CSS.button}:hover{background:var(--dsw-alias-interactive-bg-hover)}
.${CSS.button}:disabled{cursor:default;opacity:.45}
.${CSS.buttonQuiet}{background:transparent;color:var(--dsw-alias-label-tertiary);padding:0 8px}
.${CSS.buttonQuiet}:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.${CSS.recording}{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary))}
.${CSS.empty}{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;padding:12px 0}
.${CSS.switchRow}{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0}
.${CSS.switchRow} + .${CSS.switchRow}{border-top:.5px solid var(--dsw-alias-border-l2)}
/* Match the shipped Switch primitive: the checked thumb uses the foreground-on-brand
   token, not white. In dark mode brand-primary is near-white, so a white thumb on
   the white track left no visible knob and the control stopped reading as a switch. */
.${CSS.switchTrack}{box-sizing:border-box;flex:none;width:36px;height:20px;border-radius:999px;background:var(--dsw-alias-border-l3,var(--dsw-alias-border-l2));border:none;cursor:pointer;padding:2px;position:relative;corner-shape:round;transition:background-color .12s}
.${CSS.switchOn}{background:var(--dsw-alias-brand-primary)}
.${CSS.switchKnob}{display:block;position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;corner-shape:round;background:var(--dsw-alias-switch-thumb,var(--dsw-alias-label-tertiary));transition:transform .12s,background-color .12s}
.${CSS.switchOn} .${CSS.switchKnob}{transform:translateX(16px);background:var(--dsw-alias-label-primary-foreground)}
.${CSS.button}:focus-visible,.${CSS.buttonQuiet}:focus-visible,.${CSS.switchTrack}:focus-visible,.${CSS.searchClear}:focus-visible,.${CSS.disclosure}:focus-visible{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
@media (max-width:560px){
  .${CSS.row}{flex-wrap:wrap}
  .${CSS.rowText}{min-width:120px}
  .${CSS.control}{margin-left:auto;flex-wrap:wrap;justify-content:flex-end}
  .${CSS.titleRow}{flex-wrap:wrap}
}
`

/**
 * Install the page stylesheet for as long as a page is mounted.
 *
 * @param doc - Owning document.
 * @returns The disposer that removes the element again.
 */
function injectStyles(doc) {
  return retainStylesheet(doc, STYLE_TAG, STYLESHEET, STYLE_PATH)
}

/** Modifier key codes that never complete a combination on their own. */
const MODIFIER_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight'
])

/**
 * Explain a refused save in the user's own terms.
 *
 * Every rejection used to render one sentence — "the application did not accept
 * the change" — which is indistinguishable from a broken button. The registry
 * classifies its refusals precisely, so the page reports the classification.
 *
 * @param outcome - The value `saveBinding` returned.
 * @param t - Locale reader.
 * @param nameOf - Resolves a command id to its display label; the raw id is
 * the fallback for a command the catalog no longer lists.
 * @returns The sentence to show under the row.
 */
function describeFailure(outcome, t, nameOf = (id) => id) {
  const status = outcome?.status
  // A conflict arrives in two shapes: the page's pre-check returns
  // `{status: 'refused', issue: 'conflict', conflicts}`, while the registry's
  // own persistence refusal uses `{status: 'conflict', conflicts}`. Both must
  // reach the same sentence, or a refused combination reads as a broken button.
  if (status === 'conflict' || (status === 'refused' && outcome.issue === 'conflict')) {
    const ids = Array.isArray(outcome.conflicts) ? outcome.conflicts : []
    return ids.length > 0
      ? t('row.conflict', { ids: ids.map((id) => nameOf(id)).join(', ') })
      : t('status.failed')
  }
  if (status === 'unreadable') return t('status.unreadable')
  if (status === 'stale') return t('status.stale')
  if (status === 'write-failed') return t('status.writeFailed')
  if (status === 'not-ready') return t('status.notReady')
  if (status === 'not-owned') return t('status.failed')
  if (status === 'refused') {
    const issue = outcome.issue
    if (issue === 'reserved') return t('row.reserved')
    if (issue === 'modifier-required') return t('row.needsModifier')
    if (issue === 'unsupported-key') return t('row.unsupportedKey')
    if (issue === 'unsupported-browser') return t('row.unsupported')
    return t('status.failed')
  }
  return t('status.failed')
}

/**
 * Render keycap labels for a binding.
 *
 * The keys are rendered exactly as the shortcut service presents them. That
 * array is already the finished label list: on Windows `presentBinding`
 * interleaves literal ASCII plus tokens (`['Ctrl', '+', 'Q']`) because that is
 * the platform convention, and on macOS and Linux it deliberately omits them,
 * leaving the CSS gap to space the labels. Prefixing a separator here — as this
 * page used to — doubled the sign on Windows and produced "Ctrl + + + Q", and
 * inventing one on macOS would misrepresent a chord as a combination.
 *
 * A plus token is styled as a separator rather than a keycap so it keeps the
 * muted colour of punctuation instead of reading as a key the user must press.
 *
 * @param keys - Key labels from the shortcut service.
 * @param t - Locale reader.
 * @returns A row of keycaps, or the "no shortcut" placeholder.
 */
function keycaps(keys, t) {
  if (!Array.isArray(keys) || keys.length === 0) {
    return h('span', { className: CSS.keys }, t('row.unbound'))
  }
  return h(
    'span',
    { className: CSS.keys },
    keys.map((key, index) =>
      h('span', { className: key === '+' ? CSS.separator : CSS.key, key: `${key}:${index}` }, key)
    )
  )
}

/**
 * Test one row against the search query.
 *
 * The whole query is split on whitespace and every term must match, so
 * "effort up" finds "Increase reasoning effort" and "ctrl 2" finds its key.
 * Labels, presented keys, aliases and the command id are all searchable.
 *
 * @param row - A shortcut row (owned, fixed or foreign).
 * @param query - Raw text from the search field.
 * @returns Whether the row should be shown.
 */
function matchesQuery(row, query) {
  const needle = String(query ?? '').trim().toLowerCase()
  if (needle === '') return true
  const terms = needle.split(/\s+/u).filter((term) => term !== '')
  const haystack = [
    labelText(row?.label),
    ...(Array.isArray(row?.keys) ? row.keys : []),
    ...(Array.isArray(row?.aliases) ? row.aliases : []),
    typeof row?.id === 'string' ? row.id : ''
  ]
    .join(' ')
    .toLowerCase()
  return terms.every((term) => haystack.includes(term))
}

/**
 * The search field above the page's sections.
 *
 * @param props - Current query, change callback, input ref and locale reader.
 * @returns The search field.
 */
function SearchField(props) {
  const { query, onChange, inputRef, t } = props
  const clear = () => {
    onChange('')
    inputRef?.current?.focus?.()
  }
  return h(
    'div',
    { className: CSS.search, role: 'search' },
    h(
      'svg',
      { className: CSS.searchIcon, width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none', 'aria-hidden': 'true' },
      h('circle', { cx: 5.9, cy: 5.9, r: 4.4, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { d: 'm9.2 9.2 3.1 3.1', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' })
    ),
    h('input', {
      ref: inputRef,
      className: CSS.searchInput,
      type: 'search',
      value: query,
      placeholder: t('search.placeholder'),
      'aria-label': t('search.label'),
      autoComplete: 'off',
      spellCheck: false,
      onChange: (event) => onChange(event.target.value),
      onKeyDown: (event) => {
        if (event.key === 'Escape' && query !== '') {
          event.preventDefault()
          event.stopPropagation()
          clear()
        }
      }
    }),
    query === ''
      ? null
      : h(
          'button',
          { type: 'button', className: CSS.searchClear, 'aria-label': t('search.clear'), onClick: clear },
          h(
            'svg',
            { width: 10, height: 10, viewBox: '0 0 10 10', fill: 'none', 'aria-hidden': 'true' },
            h('path', {
              d: 'M2 2l6 6M8 2 2 8',
              stroke: 'currentColor',
              strokeWidth: 1.3,
              strokeLinecap: 'round'
            })
          )
        )
  )
}

/**
 * A labelled on/off switch.
 *
 * @param props - Label, description, current value, and change handler.
 * @returns The switch row.
 */
function PreferenceRow(props) {
  const { label, description, value, onChange, preference } = props
  const descriptionId = useId()
  return h(
    'div',
    { className: CSS.switchRow },
    h(
      'div',
      { className: CSS.rowText },
      h('div', { className: CSS.rowTitle }, label),
      h('p', { id: descriptionId, className: CSS.rowHint }, description)
    ),
    h(
      'button',
      {
        type: 'button',
        role: 'switch',
        'data-preference': preference,
        'aria-checked': value,
        'aria-label': label,
        'aria-describedby': descriptionId,
        className: value === true ? `${CSS.switchTrack} ${CSS.switchOn}` : CSS.switchTrack,
        onClick: () => {
          onChange(value !== true)
        }
      },
      h('span', { className: CSS.switchKnob })
    )
  )
}

/**
 * Read the literal modifier set of one keyboard event.
 *
 * The modifiers are recorded literally — `control`, `alt`, `shift`, `meta` —
 * rather than collapsed into `primary`. `primary` expands to <kbd>Cmd</kbd> on
 * macOS, so a recorded <kbd>Ctrl</kbd>+<kbd>Q</kbd> would be stored as
 * <kbd>Cmd</kbd>+<kbd>Q</kbd>: the system quit shortcut. The plugin's own
 * defaults are written literally for the same reason, and the two must agree or
 * a recorded binding would not match the one it replaces.
 *
 * @param event - A keyboard event-like object.
 * @returns Modifiers in the registry's canonical order.
 */
function modifiersOf(event) {
  const modifiers = []
  if (event.ctrlKey) modifiers.push('control')
  if (event.altKey) modifiers.push('alt')
  if (event.shiftKey) modifiers.push('shift')
  if (event.metaKey) modifiers.push('meta')
  return modifiers
}

/**
 * Build the keydown/keyup handlers used while a row is recording.
 *
 * Web and Linux keep the original keydown-only rule: one non-modifier key with
 * at least one modifier. Desktop Windows and macOS add the 0.4.0 chord rules:
 * one or two distinct non-modifier keys with 0–4 modifiers. On those desktops
 * the combination is committed when the first-pressed non-modifier key is
 * released; a keydown for a third non-modifier key is refused with
 * `row.tooManyKeys`. Modifier-only presses and auto-repeat never commit, and
 * Escape/Tab still cancel.
 *
 * @param props - Recorder callbacks, locale reader, and whether the desktop
 * chord rules apply.
 * @returns The `keydown` and `keyup` handlers to attach while recording.
 */
export function makeRecorder(props) {
  const { onCommit, onCancel, t, desktopChords = false } = props
  let pressed = []
  let modifiers = []
  let finished = false

  const keydown = (event) => {
    if (finished) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      finished = true
      onCancel()
      return
    }
    // Tab is navigation, not a combination: leave the recorder without
    // recording the key that only exists to move focus.
    if (event.key === 'Tab') {
      finished = true
      onCancel()
      return
    }

    if (!desktopChords) {
      if (MODIFIER_CODES.has(event.code)) return
      // Holding a key must not commit the same combination over and over.
      if (event.repeat) {
        event.preventDefault()
        event.stopPropagation()
        return
      }
      event.preventDefault()
      event.stopPropagation()
      const current = modifiersOf(event)
      // A Web/Linux combination needs at least one modifier; a bare key would
      // collide with ordinary typing in the composer.
      if (current.length === 0) {
        finished = true
        onCommit(undefined, t('row.needsModifier'))
        return
      }
      finished = true
      onCommit({ code: event.code, modifiers: current })
      return
    }

    event.preventDefault()
    event.stopPropagation()
    if (event.repeat) return
    // A modifier on its own is never a complete combination.
    if (MODIFIER_CODES.has(event.code)) return
    if (pressed.includes(event.code)) return
    if (pressed.length >= 2) {
      finished = true
      onCommit(undefined, t('row.tooManyKeys'))
      return
    }
    pressed = [...pressed, event.code]
    modifiers = modifiersOf(event)
  }

  const keyup = (event) => {
    if (!desktopChords) return
    event.preventDefault()
    event.stopPropagation()
    if (finished) return
    if (MODIFIER_CODES.has(event.code)) return
    // Only releasing the first-pressed non-modifier key completes the gesture;
    // releasing the second key first keeps the chord pending.
    if (pressed.length === 0 || event.code !== pressed[0]) return
    finished = true
    const codes = [...pressed]
    onCommit({
      code: codes[0],
      ...(codes[1] === undefined ? {} : { secondCode: codes[1] }),
      modifiers: [...modifiers]
    })
  }

  return { keydown, keyup }
}

/**
 * One editable row for a command this plugin owns.
 *
 * The row's own surface is a button (the shipped shortcut editor uses the same
 * pattern): the title, hint and keycaps all sit above it so the whole row is a
 * pointer target while the visible Change label stays a non-focusable caption.
 * Secondary actions are real buttons above the row surface.
 *
 * @param props - Row data and the shortcut service faces.
 * @returns The row.
 */
function EditableRow(props) {
  const { row, t, recordingId, setRecordingId, save, describeBinding, nameOf, desktopChords } = props
  const [feedback, setFeedback] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const active = recordingId === row.id
  const name = labelText(row.label) || row.id
  const rowButtonRef = useRef(null)
  const rowRef = useRef(null)
  const wasActive = useRef(false)

  const finish = useCallback(
    (outcome) => {
      if (outcome?.status === 'saved') setFeedback({ tone: 'ok', text: t('row.saved') })
      else setFeedback({ tone: 'error', text: describeFailure(outcome, t, nameOf) })
    },
    [nameOf, t]
  )

  const commit = useCallback(
    async (binding, message) => {
      setRecordingId(undefined)
      if (message !== undefined) {
        setFeedback({ tone: 'error', text: message })
        return
      }
      setBusy(true)
      try {
        finish(await save(row.id, binding))
      } finally {
        setBusy(false)
      }
    },
    [finish, row.id, save, setRecordingId]
  )

  const cancel = useCallback(() => {
    setRecordingId(undefined)
    setFeedback(undefined)
  }, [setRecordingId])

  useEffect(() => {
    if (!active) return undefined
    const recorder = makeRecorder({ onCommit: commit, onCancel: cancel, t, desktopChords: desktopChords === true })
    window.addEventListener('keydown', recorder.keydown, true)
    if (desktopChords === true) window.addEventListener('keyup', recorder.keyup, true)
    return () => {
      window.removeEventListener('keydown', recorder.keydown, true)
      if (desktopChords === true) window.removeEventListener('keyup', recorder.keyup, true)
    }
  }, [active, commit, cancel, t, desktopChords])

  // Moving focus outside the row leaves the recorder: a field the user clicked
  // must receive typing, not a recorded combination.
  useEffect(() => {
    if (!active) return undefined
    const handler = (event) => {
      if (rowRef.current !== null && !rowRef.current.contains(event.target)) cancel()
    }
    document.addEventListener('focusin', handler, true)
    return () => document.removeEventListener('focusin', handler, true)
  }, [active, cancel])

  // Return focus to the row that owned the recorder when it closes, so a
  // keyboard user is not dropped at the top of the page after saving or
  // cancelling. Switching straight to another row leaves that row's own
  // auto-focused Cancel button in charge.
  useEffect(() => {
    const focusWasLost = document.activeElement === null || document.activeElement === document.body
    if (wasActive.current && !active && recordingId === undefined && focusWasLost) {
      rowButtonRef.current?.focus?.()
    }
    wasActive.current = active
  }, [active, recordingId])

  // "Saved" is transient: the row itself is the feedback surface, not a status
  // paragraph at the bottom of a long page the user cannot see.
  useEffect(() => {
    if (feedback?.tone !== 'ok') return undefined
    const timer = setTimeout(() => setFeedback(undefined), 2400)
    return () => clearTimeout(timer)
  }, [feedback])

  // `describeBinding` answers for an arbitrary candidate binding, so it lists
  // every command that holds the combination — including this row, which
  // trivially overlaps its own binding. The canonical editor drops its own id
  // before reporting, and so does this page: a command never conflicts with
  // itself, it merely describes the combination it already holds.
  const conflict = useMemo(() => {
    if (row.binding === null || row.binding === undefined) return []
    const conflicts = describeBinding?.(row.binding)?.conflicts ?? []
    return conflicts.filter((id) => id !== row.id).map((id) => nameOf(id))
  }, [row.binding, row.id, describeBinding, nameOf])

  const issue = row.issue ?? undefined
  const issueText =
    issue === 'reserved'
      ? t('row.reserved')
      : issue === 'unsupported-browser'
        ? t('row.unsupported')
        : issue === 'modifier-required'
          ? t('row.needsModifier')
          : issue === 'unsupported-key'
            ? t('row.unsupportedKey')
            : undefined
  const conflictText = conflict.length > 0 ? t('row.conflict', { ids: conflict.join(', ') }) : undefined

  const start = () => {
    setFeedback(undefined)
    setRecordingId(row.id)
  }

  const run = useCallback(
    async (operation) => {
      setBusy(true)
      try {
        finish(await save(row.id, operation))
      } finally {
        setBusy(false)
      }
    },
    [finish, row.id, save]
  )

  return h(
    'div',
    {
      ref: rowRef,
      className: active ? `${CSS.row} ${CSS.rowRecording}` : CSS.row,
      'data-recording': active ? 'true' : undefined
    },
    active
      ? null
      : h('button', {
          type: 'button',
          ref: rowButtonRef,
          className: CSS.rowButton,
          'aria-label': t('row.edit', { label: name }),
          disabled: busy,
          onClick: start
        }),
    h(
      'div',
      { className: CSS.rowText },
      h('div', { className: CSS.rowTitle }, name),
      active ? h('p', { className: CSS.rowHint, role: 'status' }, t('row.recordHint')) : null,
      feedback === undefined
        ? null
        : h(
            'p',
            {
              className:
                feedback.tone === 'error' ? `${CSS.rowHint} ${CSS.rowHintError}` : `${CSS.rowHint} ${CSS.rowHintOk}`,
              role: feedback.tone === 'error' ? 'alert' : 'status'
            },
            feedback.text
          ),
      issueText === undefined ? null : h('p', { className: `${CSS.rowHint} ${CSS.rowHintError}` }, issueText),
      conflictText === undefined ? null : h('p', { className: CSS.rowHint }, conflictText)
    ),
    h(
      'div',
      { className: CSS.control },
      active
        ? h('span', { className: `${CSS.keys} ${CSS.recording}` }, t('row.recording'))
        : keycaps(row.keys, t),
      active
        ? h('button', { type: 'button', className: CSS.button, onClick: cancel, autoFocus: true }, t('row.cancel'))
        : h('span', { className: `${CSS.button} ${CSS.buttonQuiet}`, 'aria-hidden': 'true' }, t('row.change')),
      !active && row.modified === true
        ? h(
            'button',
            {
              type: 'button',
              className: `${CSS.button} ${CSS.buttonQuiet}`,
              'aria-label': t('row.restoreLabel', { label: name }),
              disabled: busy,
              onClick: () => {
                void run('reset')
              }
            },
            t('row.restore')
          )
        : null,
      !active && row.binding !== null && row.binding !== undefined
        ? h(
            'button',
            {
              type: 'button',
              className: `${CSS.button} ${CSS.buttonQuiet}`,
              'aria-label': t('row.removeLabel', { label: name }),
              disabled: busy,
              onClick: () => {
                void run('clear')
              }
            },
            t('row.remove')
          )
        : null
    )
  )
}

/**
 * One read-only reference row.
 *
 * @param props - Row data and the locale reader.
 * @returns The row.
 */
function ReferenceRow(props) {
  const { row, t } = props
  return h(
    'div',
    { className: CSS.row },
    h(
      'div',
      { className: CSS.rowText },
      h('div', { className: CSS.rowTitle }, labelText(row.label) || row.id)
    ),
    h('div', { className: CSS.control }, keycaps(row.keys, t))
  )
}

/**
 * One titled group of the page.
 *
 * @param props - Title, optional description, count, an optional header action,
 * a section discriminator, and the group's content.
 * @returns The section element.
 */
function Section(props) {
  const { title, description, count, action, name, children } = props
  const headingId = useId()
  return h(
    'section',
    { className: CSS.section, 'aria-labelledby': headingId, 'data-shortcut-section': name },
    h(
      'div',
      { className: CSS.sectionHead },
      h('h3', { id: headingId, className: CSS.sectionTitle }, title),
      count === undefined ? null : h('span', { className: CSS.count, 'aria-hidden': 'true' }, String(count)),
      action ?? null
    ),
    description === undefined ? null : h('p', { className: CSS.sectionText }, description),
    children
  )
}

const EMPTY_FIXED_CATALOG = Object.freeze([])

/** Subscribe no-op for a service that does not publish a fixed catalog. */
function subscribeNoFixed() {
  return () => {}
}

/** Stable empty snapshot for a service that does not publish a fixed catalog. */
function getNoFixed() {
  return EMPTY_FIXED_CATALOG
}

/**
 * Build the page component.
 *
 * @param service - The plugin's shared service faces.
 * @returns A React component suitable for a `settings.section` registration.
 */
export function createSettingsPage(service) {
  /**
   * The Keyboard Shortcuts page.
   *
   * @param props - Slot props. `t` is the section's bound locale reader.
   * @returns The page element tree.
   */
  return function KeyboardShortcutPage(props) {
    const { t } = props
    const [recordingId, setRecordingId] = useState(undefined)
    const [query, setQuery] = useState('')
    const [referenceOpen, setReferenceOpen] = useState(false)
    const searchRef = useRef(null)
    const referenceId = useId()

    const catalog = useSyncExternalStore(service.subscribeCatalog, service.getCatalog, service.getCatalog)
    const prefs = useSyncExternalStore(service.subscribePrefs, service.getPrefs, service.getPrefs)
    const fixedCatalog = useSyncExternalStore(
      service.subscribeFixedCatalog ?? subscribeNoFixed,
      service.getFixedCatalog ?? getNoFixed,
      service.getFixedCatalog ?? getNoFixed
    )
    const desktopChords =
      service.runtime === 'desktop' && (service.platform === 'windows' || service.platform === 'macos')

    useEffect(() => {
      if (typeof document === 'undefined') return undefined
      return injectStyles(document)
    }, [])

    // Hold the recorder suspension for exactly as long as a row is recording, so
    // the native keyboard bridge does not swallow the stroke being recorded.
    useEffect(() => {
      void service.setRecording(recordingId !== undefined)
      return () => {
        if (recordingId !== undefined) void service.setRecording(false)
      }
    }, [recordingId])

    // `catalog` and `prefs` are the subscription identities, not inputs: the
    // effective rows are derived from both, so re-deriving when either changes
    // is the whole point. Listing them as dependencies is what makes the table
    // follow a save.
    const rows = useMemo(() => {
      void catalog
      void prefs
      return typeof service.ownedRows === 'function' ? service.ownedRows() : []
    }, [catalog, prefs, service])

    const others = useMemo(() => {
      void catalog
      void prefs
      void fixedCatalog
      return typeof service.foreignRows === 'function' ? service.foreignRows() : []
    }, [catalog, prefs, fixedCatalog, service])

    const fixed = useMemo(
      () => (typeof service.fixedKeys === 'function' ? service.fixedKeys() : []),
      [service, t]
    )

    const labelsById = useMemo(() => {
      const map = new Map()
      const list = Array.isArray(catalog) ? catalog : []
      for (const row of list) {
        const label = labelText(row?.label)
        if (label !== '') map.set(row.id, label)
      }
      for (const row of rows) {
        const label = labelText(row?.label)
        if (label !== '') map.set(row.id, label)
      }
      for (const row of Array.isArray(fixedCatalog) ? fixedCatalog : []) {
        const label = labelText(row?.label)
        if (label !== '') map.set(row.id, label)
      }
      return map
    }, [catalog, rows, fixedCatalog])

    const nameOf = useCallback((id) => labelsById.get(id) ?? id, [labelsById])

    const filtering = query.trim() !== ''
    const shownRows = filtering ? rows.filter((row) => matchesQuery(row, query)) : rows
    const shownFixed = filtering ? fixed.filter((row) => matchesQuery(row, query)) : fixed
    const shownOthers = filtering ? others.filter((row) => matchesQuery(row, query)) : others
    const totalMatches = shownRows.length + shownFixed.length + shownOthers.length
    const modifiedCount = rows.filter((row) => row.modified === true).length
    const unboundDefaultCount = rows.filter((row) => (row.binding === null || row.binding === undefined) && row.modified !== true).length

    return h(
      'div',
      { className: CSS.root },
      h(
        'header',
        { className: CSS.header },
        h(
          'div',
          { className: CSS.titleRow },
          h('h2', { className: CSS.title }, t('page.title')),
          modifiedCount > 0
            ? h('span', { className: CSS.modified }, t('page.modified', { count: modifiedCount }))
            : null
        ),
        h('p', { className: CSS.intro }, t('page.description'))
      ),

      h(SearchField, { query, onChange: setQuery, inputRef: searchRef, t }),

      filtering
        ? h(
            'p',
            { className: CSS.searchSummary, role: 'status' },
            totalMatches === 0 ? t('search.empty') : t('search.results', { count: totalMatches })
          )
        : null,

      filtering && shownRows.length === 0
        ? null
        : h(
            Section,
            {
              title: t('section.plugin.title'),
              description: t('section.plugin.description'),
              count: shownRows.length,
              name: 'plugin'
            },
            !filtering && unboundDefaultCount > 0
              ? h('p', { className: CSS.note }, t('section.plugin.unboundNote', { count: unboundDefaultCount }))
              : null,
            shownRows.length === 0
              ? h('p', { className: CSS.empty }, t('section.empty'))
              : h(
                  'div',
                  { className: CSS.card },
                  shownRows.map((row) =>
                    h(EditableRow, {
                      key: row.id,
                      row,
                      t,
                      recordingId,
                      setRecordingId,
                      save: service.saveBinding,
                      describeBinding: service.describeBinding,
                      nameOf,
                      desktopChords
                    })
                  )
                )
          ),

      filtering
        ? null
        : h(
            Section,
            {
              title: t('section.input.title'),
              description: t('section.input.description'),
              name: 'input'
            },
            h(
              'div',
              { className: CSS.card },
              h(PreferenceRow, {
                label: t('input.optimize.label'),
                description: t('input.optimize.description'),
                value: prefs.optimizeComposerKeys === true,
                preference: 'optimizeComposerKeys',
                onChange: (next) => {
                  service.setPref('optimizeComposerKeys', next)
                }
              }),
              h(PreferenceRow, {
                label: t('input.takeover.label'),
                description: t('input.takeover.description'),
                value: prefs.takeOverShortcutKey === true,
                preference: 'takeOverShortcutKey',
                onChange: (next) => {
                  service.setPref('takeOverShortcutKey', next)
                }
              })
            )
          ),

      filtering && shownFixed.length === 0
        ? null
        : h(
            Section,
            {
              title: t('section.fixed.title'),
              description: t('section.fixed.description'),
              count: shownFixed.length,
              name: 'fixed'
            },
            shownFixed.length === 0
              ? h('p', { className: CSS.empty }, t('section.empty'))
              : h(
                  'div',
                  { className: CSS.card },
                  shownFixed.map((row) => h(ReferenceRow, { key: row.id, row, t }))
                )
          ),

      filtering && shownOthers.length === 0
        ? null
        : h(
            Section,
            {
              title: t('section.core.title'),
              description: t('section.core.description'),
              count: shownOthers.length,
              name: 'core',
              action: filtering
                ? null
                : h(
                    'button',
                    {
                      type: 'button',
                      className: referenceOpen ? `${CSS.disclosure} ${CSS.disclosureOpen}` : CSS.disclosure,
                      'aria-expanded': referenceOpen,
                      'aria-controls': referenceId,
                      onClick: () => setReferenceOpen((open) => !open)
                    },
                    referenceOpen
                      ? t('section.core.collapse')
                      : t('section.core.expand', { count: shownOthers.length }),
                    h(
                      'svg',
                      { width: 10, height: 10, viewBox: '0 0 10 10', fill: 'none', 'aria-hidden': 'true' },
                      h('path', {
                        d: 'm2 4 3 3 3-3',
                        stroke: 'currentColor',
                        strokeWidth: 1.2,
                        strokeLinecap: 'round',
                        strokeLinejoin: 'round'
                      })
                    )
                  )
            },
            h(
              'div',
              {
                className: CSS.card,
                id: referenceId,
                hidden: !filtering && !referenceOpen
              },
              shownOthers.length === 0
                ? h('p', { className: CSS.empty }, t('section.empty'))
                : shownOthers.map((row) => h(ReferenceRow, { key: row.id, row, t }))
            )
          )
    )
  }
}

export { CSS, STYLESHEET, injectStyles, keycaps, describeFailure, matchesQuery }
