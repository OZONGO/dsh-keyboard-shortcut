# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.1] - 2026-10-24

### Fixed

- **Every shortcut shipped unbound in the DSH Desktop shell.** The shell is
  Electron composed over the Web client, and it publishes no
  `html[data-platform]` marker — that marker would make the shortcut service
  demand a native keyboard bridge the shell does not provide, and the service
  constructor throws without one. `@deepseek-ai/dsh-client-shortcuts` therefore
  classifies the window as `web:<os>`, so `desktop:windows` never matched and
  `Ctrl+Q`, `Ctrl+1`, `Ctrl+2`, `Alt+A` and `Ctrl+L` all resolved to nothing.
  The plugin now reads the shell for itself and delivers those combinations
  through `observeFixedInput`, the same raw-input path it already used for the
  page keys. A registry binding always wins, so a press can never run an action
  twice, and the two paths share one action table so they cannot diverge.
- **Recording a shortcut reported "The application did not accept the change."**
  `ShortcutPersistence.edit` re-validates every write with
  `bindingIssue(binding, 'web', platform)`, which refuses all five defaults —
  `unsupported-browser` for most, `reserved` for `Ctrl+Q` — and the page turned
  every classification into one generic sentence. A combination the registry
  accepts is still written there, so it keeps appearing in DSH's own shortcut
  reference; one it refuses only because of the misclassification is now stored
  in this plugin's preference document and delivered by it. Anything else is
  refused with the actual reason: which command holds the combination, that a
  modifier is required, that the key is reserved, or that the file could not be
  written.
- **The status-page shortcut revealed whatever page the sidebar was showing.**
  `Alt+A` focused *any* open browser tab in the session, so a user with a
  documentation page in the sidebar got that page back instead of the status
  page. A tab is now reused only while it is showing `status.deepseek.com`; a tab
  on another address is left alone and the status page opens beside it. The
  address is read from the browser tab type's persisted store, and a tab whose
  address is not known yet — the one the plugin just opened — is reused only
  until its first navigation lands.

### Changed

- The settings page reports the reason a binding was refused instead of one
  generic failure, and marks a self-delivered row so it is clear why that
  binding is missing from the application's shortcut reference.
- The recorder stores modifiers literally (`control`, `alt`, `shift`, `meta`)
  instead of collapsing <kbd>Ctrl</kbd> and <kbd>Cmd</kbd> into `primary`. On
  macOS the old form stored a recorded <kbd>Ctrl</kbd>+<kbd>Q</kbd> as
  <kbd>Cmd</kbd>+<kbd>Q</kbd>, which is the system quit shortcut.

## [0.2.0] - 2026-10-16

### Added

- **`Alt+A` opens the DeepSeek status page in the sidebar browser** (Desktop).
  The page is reused: a second press reveals the browser tab that is already
  open, expanding the column first if it is collapsed, instead of piling up
  duplicate tabs. The sidebar's own `openTab` cannot do this — the browser tab
  type is registered `multiple: true`, so it always mints a new tab — so the
  lookup is done against the sidebar's tab inventory before opening. A tab
  belonging to another session is ignored, because the sidebar only reveals tabs
  in the session on screen.
- **`Ctrl+L` expands or collapses the task list** (Desktop). DSH keeps the
  collapsed state inside the panel component and publishes no handle, so the
  shortcut presses the same header button a click would. A session with no task
  list renders no panel at all, which is reported as "no task list is open"
  rather than treated as a failure.

### Fixed

- **`Ctrl+Q`, `Ctrl+1` and `Ctrl+2` reported their capability as unavailable.**
  The Remote permission namespace is a Cordis service named
  `remote.permissionPresets`, not a property of the `remote` service, and the
  `sessions` and `modelDirectories` services were read as bare context
  properties. Cordis rejects all three reads for a plugin that does not declare
  them in `inject`, so every shortcut failed its resolution no matter how the
  session was configured and the generic "unavailable" notice was shown. They
  are now resolved with `ctx.get`, the lookup form that works for any provided
  service. The on-screen pickers were never affected because they belong to
  plugins that do declare these services.
- **The settings page rendered three `+` signs per binding.** DSH's
  `describeBinding` already returns a presentation array carrying its own `+`
  separators (`['Ctrl', '+', 'Q']` on Windows), and the page added a second
  separator while rendering. Keycaps are now drawn verbatim, matching the
  `ShortcutKeys` primitive, so wide combinations keep their single separator
  and chords (`Ctrl+K`, `C`) stay adjacent as the service intends.
- **Every row on the settings page reported a conflict with itself.** The page
  asked `describeBinding` about the row's own binding, and that function
  answers for an arbitrary candidate: it lists every command holding the
  combination, and a binding trivially overlaps itself. Each row therefore
  accused itself — `Ctrl+Q` naming `keyboard-shortcut.cycle-permission`,
  `Ctrl+1` naming `keyboard-shortcut.effort-down`. The row's own id is now
  filtered out before the hint is rendered, matching the shipped shortcut
  editor, so only genuine conflicts with other commands are shown.

## [0.1.0] - 2026-10-14

Initial release.

### Added

- **Keyboard shortcuts settings page.** A page in DSH's Settings panel, placed
  directly after General, listing this plugin's editable bindings, a read-only
  reference of every other registered command, and the input-optimisation
  switch.
- **Keyboard glyph on the settings navigation row.** Drawn in the product icon
  language — 16×16 box, `currentColor` outline strokes, 1.25 unit weight — and
  applied with a CSS mask because DSH chooses navigation icons with a hardcoded
  switch on the section id.
- **`Ctrl+/` opens the settings page.** Claimed through the shortcut preference
  layer, so it appears as a customised binding and can be restored. The built-in
  shortcut reference moves off that key and stays reachable from Settings →
  General → Edit shortcuts.
- **`Ctrl+Q` cycles the permission mode** (Desktop Windows and macOS). The mode
  list is read live from the Host catalog and followed when it changes, so modes
  contributed by other plugins are included.
- **`Ctrl+1` and `Ctrl+2` step the reasoning effort** down and up (Desktop). Steps
  clamp at both ends rather than wrapping, because the level past the maximum is
  usually "off".
- **`PgUp` and `PgDn` move between inputs.** They activate DSH's turn rail marks,
  so history paging and scroll compensation stay owned by the feature that
  implements them. Because DSH's shortcut registry rejects `PageUp`/`PageDown` as
  binding codes, these two keys are read from the raw input stream instead of
  being registered, and appear on the settings page as read-only rows.
- **Input-optimisation switch** (off by default). Rotates the composer's Enter
  gestures: Enter inserts a line break, `Ctrl+Enter` sends, and `Shift+Enter`
  uses the complementary Queue/Steer action.
- **Transient notices** for permission-mode changes, reasoning-effort changes,
  end stops, and unavailable capabilities.

### Notes

- Both preferences are stored per device in browser storage, beside the key
  bindings DSH itself stores there. One machine's choice cannot rewrite
  another's.
- Every integration degrades to "the feature is unavailable" rather than breaking
  the interface.

[Unreleased]: https://github.com/OZONGO/dsh-keyboard-shortcut/compare/v0.2.1...HEAD
[0.2.1]: https://github.com/OZONGO/dsh-keyboard-shortcut/releases/tag/v0.2.1
[0.2.0]: https://github.com/OZONGO/dsh-keyboard-shortcut/releases/tag/v0.2.0
[0.1.0]: https://github.com/OZONGO/dsh-keyboard-shortcut/releases/tag/v0.1.0
