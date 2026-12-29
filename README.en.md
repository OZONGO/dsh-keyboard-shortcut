# dsh-keyboard-shortcut

**A keyboard-first control layer for DeepSeek Harness (DSH).**

[中文](README.md) | English

[![npm version](https://img.shields.io/npm/v/dsh-keyboard-shortcut.svg)](https://www.npmjs.com/package/dsh-keyboard-shortcut)
[![DSH](https://img.shields.io/badge/DSH-%5E0.4.0--rc.1-4d6bfe.svg)](https://github.com/deepseek-ai/deepseek-harness)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

This plugin adds a **Settings → Keyboard shortcuts** page to DSH, six rebindable
commands, fixed prompt navigation, and an optional Enter-gesture remap for the
composer. It uses DSH's own shortcut registry, settings shell, permission
catalog, model selector, turn rail, task list, and right sidebar instead of
reimplementing them.

## Features

- **Keyboard shortcuts settings page** under **Settings → Keyboard shortcuts**,
  with search, grouped cards, inline save feedback, **Clear**, and **Restore
  default** actions.
- **Six rebindable commands**: open this settings page, cycle permission mode,
  decrease or increase reasoning effort, open the DeepSeek status page, and
  expand or collapse the task list.
- **Prompt navigation** with <kbd>PgUp</kbd> and <kbd>PgDn</kbd>, moving between
  turns through DSH's own turn rail.
- **Input behaviour switches**: rotate the composer's Enter gestures, and choose
  whether <kbd>Ctrl</kbd>+<kbd>/</kbd> opens this settings page.
- **A read-only application shortcut reference** on the same page, so conflicts
  can be understood without leaving Settings.
- **English and Simplified Chinese UI**, following DSH's theme tokens, language,
  and keyboard conventions.

## Requirements

| Component | Requirement |
| --- | --- |
| DeepSeek Harness | `^0.4.0-rc.1` — the 0.4 line. DSH 0.3.x and earlier are not supported. |
| Node.js | `^24.22.3 \|\| >=26.13.1` for development and CLI use; this matches DSH 0.4.0's own requirement. |
| React | `^19.3.1` peer, supplied by DSH. The plugin bundles no runtime dependencies of its own. |

Both **DSH Desktop** and **DSH Web** are supported. On Web, the five desktop
commands are registered and rebindable but start unbound, because DSH's browser
shortcut rules reject their shipped desktop combinations. <kbd>Ctrl</kbd>+<kbd>/</kbd>
and the two page keys work on both.

## Install

### dsh-market Plugin Market (recommended)

If the dsh-market plugin is installed, search for `dsh-keyboard-shortcut` on the
**Plugin Market** page to install it.

### Install on DSH Desktop

1. Open the **Plugins** page.
2. Choose **Add plugin** and install `dsh-keyboard-shortcut`.
3. Enable the bundle. Reopen the window or restart DSH if DSH asks.

### From the CLI (Web profile)

Install:

```sh
dsh plugin --profile <profile> add dsh-keyboard-shortcut
```

Update:

```sh
dsh plugin --profile <profile> update dsh-keyboard-shortcut
```

Replace `<profile>` with your Web profile name (often `web`), then restart that
profile.

**DSH Desktop's `desktop` profile is managed by the Electron app**: install from
the app's Plugins page (or dsh-market); the `dsh` command refuses to manage the
`desktop` profile.

For a local checkout, use the development install flow in
[docs/development.md](docs/development.md). A `file:` dependency is copied, not
linked, so rebuild and copy the artifacts after changing sources.

## Quick start

After enabling the plugin, open **Settings → Keyboard shortcuts**, or press
<kbd>Ctrl</kbd>+<kbd>/</kbd> (<kbd>Cmd</kbd>+<kbd>/</kbd> on macOS) when the
takeover is on.

- **Plugin shortcuts**: click a row or **Change**, then press a new combination.
  <kbd>Esc</kbd> or <kbd>Tab</kbd> cancels recording. Use **Clear** to leave a
  command unbound, or **Restore default** to remove its override.
- **Input behaviour**: the two switches described under
  [Preferences and stored data](#preferences-and-stored-data).
- **Input navigation**: <kbd>PgUp</kbd> and <kbd>PgDn</kbd>, shown read-only.
- **Application shortcuts**: a read-only reference of DSH and other plugins'
  commands. It starts collapsed and opens while a search is active.

The search field filters every list by command label, presented key, alias, or
command id.

## Shortcuts

| Action | Default | Default profiles |
| --- | --- | --- |
| Open Keyboard shortcuts settings | <kbd>Ctrl</kbd>+<kbd>/</kbd> (<kbd>Cmd</kbd>+<kbd>/</kbd> on macOS) | All, through a user-level override |
| Cycle permission mode | <kbd>Ctrl</kbd>+<kbd>Q</kbd> | DSH Desktop: Windows and macOS |
| Decrease reasoning effort | <kbd>Ctrl</kbd>+<kbd>1</kbd> | DSH Desktop: Windows, macOS, and Linux |
| Increase reasoning effort | <kbd>Ctrl</kbd>+<kbd>2</kbd> | DSH Desktop: Windows, macOS, and Linux |
| Open the DeepSeek status page | <kbd>Alt</kbd>+<kbd>A</kbd> | DSH Desktop: Windows, macOS, and Linux |
| Expand or collapse the task list | <kbd>Ctrl</kbd>+<kbd>L</kbd> | DSH Desktop: Windows, macOS, and Linux |
| Go to previous / next input | <kbd>PgUp</kbd> / <kbd>PgDn</kbd> | All platforms; fixed |

All six registered commands are rebindable from this plugin's settings page.
<kbd>PgUp</kbd> and <kbd>PgDn</kbd> are not registered commands: DSH's shortcut
code whitelist rejects those codes, so the plugin reads them directly and shows
them as read-only rows. They do not appear in DSH's own shortcut reference.

The desktop defaults use literal <kbd>Ctrl</kbd> and <kbd>Alt</kbd>, not Cmd:
on macOS they are <kbd>Ctrl</kbd>+<kbd>Q</kbd>, <kbd>Ctrl</kbd>+<kbd>1</kbd>,
<kbd>Ctrl</kbd>+<kbd>2</kbd>, <kbd>Ctrl</kbd>+<kbd>L</kbd>, and
<kbd>Option</kbd>+<kbd>A</kbd>. There is no default for
<kbd>Ctrl</kbd>+<kbd>Q</kbd> on DSH Desktop for Linux; the command still exists
and can be assigned a different combination.

### How Ctrl+/ is claimed

<kbd>Ctrl</kbd>+<kbd>/</kbd> is already DSH's built-in shortcut-reference
binding. This plugin does not declare a conflicting default. Instead, when
**Use Ctrl+/ to open this page** is on, it writes two ordinary user-level
overrides: it clears DSH's `shortcuts.open` binding and gives
`keyboard-shortcut.open` the same combination.

- Both rows appear as customised in DSH's shortcut reference.
- If you have already customised DSH's built-in <kbd>Ctrl</kbd>+<kbd>/</kbd>,
  the plugin leaves your choice alone.
- Turning the switch off restores both defaults. Restoring the default on either
  row in DSH's shortcut reference undoes that row's half of the takeover.
- Pressing <kbd>Ctrl</kbd>+<kbd>/</kbd> again while the shortcut reference dialog is open closes that dialog instead of opening Settings on top of it.

## Behaviour details

### Permission mode cycling

- Reads the live permission catalog from the Host, so modes added, renamed, or
  removed by other plugins are followed without a restart.
- Wraps from the last mode to the first. A session on an unlisted value such as
  `custom`, or on a preset the Host has removed, moves to the first advertised
  mode.
- Requires an open session and a deployment that publishes permission presets.
- Every mode the Host advertises — including `danger-full-access` and `auto` —
  switches immediately through DSH's `/permission` command. The risk
  confirmation in DSH 0.4.0's permission picker is a picker-only gate and does
  not block the complete `/permission <preset>` command.
- Follows DSH's connection generation and re-reads the permission catalog after
  a reconnect or Host change.

### Reasoning effort

- Steps one level in the order advertised by the selected model. The order is
  the model's own escalation order, not a fixed plugin list.
- Clamps at both ends and reports that the limit has been reached. It never
  wraps; wrapping past the highest level could silently switch reasoning off.
- Uses the same per-session model directory as the composer's model picker, so
  the shortcut and the on-screen selector stay in sync.
- Requires an open session with a model that advertises reasoning levels.
  Continuable subagents are allowed; `one-shot` and unknown addressed modes are
  refused because their selection belongs to the parent.

### Status page

- Opens <https://status.deepseek.com/> in DSH's right sidebar browser.
- Reuses a tab only while it is showing the status host, or while it is the tab
  this plugin just opened and its address is not known yet. A tab showing another
  page is left untouched and a new tab is opened beside it.
- Expands a collapsed sidebar before revealing the tab. A tab belonging to
  another session is ignored.
- Requires an open session and the right sidebar.

### Task list

- Expands or collapses the task list DSH shows above the composer, by pressing
  the panel's own header button.
- Acts on the active conversation's panel when the composer region is marked.
- Reports **This session has no task list.** when the session has no checklist.

### Prompt navigation

- <kbd>PgUp</kbd> and <kbd>PgDn</kbd> move to the previous or next turn through
  DSH's turn rail. Each turn is anchored at its first user input.
- At either end, the plugin reports that there is no previous or next input. If
  the layout has no turn navigator, it reports that instead.
- Ignored while a modifier is held, during IME composition, inside a modal, or
  inside a terminal. Terminals keep these keys for their own scrollback.

### Enter-gesture remap

The **Use the optimised composer keys** switch is off by default. When it is on,
the composer's Enter gestures rotate:

| Gesture | Switch off (DSH default) | Switch on |
| --- | --- | --- |
| <kbd>Enter</kbd> | Send | Insert a line break |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>Enter</kbd> | Complementary Queue/Steer | Send |
| <kbd>Shift</kbd>+<kbd>Enter</kbd> | Insert a line break | Complementary Queue/Steer |

The remap only rewrites the modifier flags on the original trusted Enter event
inside the composer; it does not call `preventDefault` or `stopPropagation`. It
stands down, leaving stock behaviour, during IME composition, while the
slash/mention menu is open, outside the editable composer, inside an inert
subtree, and for <kbd>Alt</kbd>+<kbd>Enter</kbd> or
<kbd>Ctrl</kbd>+<kbd>Meta</kbd>+<kbd>Enter</kbd>.

## Customising shortcuts

Changes are saved through DSH's shortcut registry. An accepted binding appears in
both this page and DSH's own shortcut reference; a refused binding is not stored.
The page reports the reason in the row that changed, including:

- a conflict, naming the command that already holds the combination;
- a combination reserved by the system;
- a missing modifier;
- a key the registry cannot assign;
- a combination not available in the current browser environment;
- a stale revision, unreadable shortcut file, or write failure.

The plugin only edits its own commands. Other plugins' commands and DSH's fixed
actions remain visible in **Application shortcuts** as a read-only reference and
stay owned by their own settings.

On Windows/macOS Desktop the recorder accepts one or two overlapping non-modifier
keys and allows zero modifiers; Web/Linux still require at least one modifier.

## Preferences and stored data

| Switch on the page | Internal key | Default |
| --- | --- | --- |
| **Use the optimised composer keys** | `optimizeComposerKeys` | off |
| **Use Ctrl+/ to open this page** | `takeOverShortcutKey` | on |

Both switches are stored per device and origin in browser `localStorage` under
`dsh.keyboard-shortcut.v1`. They are not Host settings. Clearing site data resets
them to these defaults. If storage is unavailable or a write fails, a switch
still takes effect for the current session but cannot persist.

Shortcut overrides are owned by DSH's shortcut registry, not by this plugin's
preference document. Web stores them in origin-local `dsh.keybindings.v1`;
Desktop stores them in `userData/keybindings.json`. Disabling this bundle does
not erase either the switches or DSH's stored overrides.

## Privacy and failure behaviour

- The Host half is an intentional empty `apply`: it owns no Host service, Remote,
  configuration schema, or credentials, and collects no telemetry.
- The browser half reads and writes only the local DSH surfaces and storage
  described above. It makes no network requests of its own; the status-page
  shortcut asks DSH's sidebar browser to load <https://status.deepseek.com/>.
- Integrations degrade individually. A missing service disables only the affected
  command; a conflicting default skips only that command and logs a warning; the
  rest of the plugin remains available.
- The status-page tab lookup, task-list toggle, and turn navigation read DSH DOM
  surfaces because DSH exposes no service for those operations. If a future DSH
  changes those shapes, the affected action can report that it is unavailable
  while the other features continue to work.
- Disabling the bundle removes the settings page, commands, fixed page keys, and
  composer remap. Stored switches and shortcut overrides remain as described
  above.

## Troubleshooting

- **<kbd>Ctrl</kbd>+<kbd>/</kbd> still opens DSH's shortcut reference.** Check
  that **Use Ctrl+/ to open this page** is on. If DSH's built-in
  <kbd>Ctrl</kbd>+<kbd>/</kbd> was customised before, the plugin deliberately
  leaves it alone; restore that command's default, then toggle the plugin's
  switch off and on.
- **Desktop shortcuts show “No shortcut” on Web.** This is expected: the commands
  start unbound in a browser window. Click the row and assign a Web-friendly
  combination.
- **<kbd>Ctrl</kbd>+<kbd>Q</kbd> does nothing on DSH Desktop for Linux.** There
  is no default for that platform. Assign a different combination on the page.
- **A shortcut disappeared after another plugin was enabled.** Another plugin
  already claims that default. That one command is skipped and a warning is
  logged; assign another combination or disable the conflicting plugin.
- **The status page opened a new tab instead of reusing one.** The plugin reuses
  only a tab showing `status.deepseek.com` (or the tab it just opened). This is
  deliberate, so it never reveals an unrelated page in the sidebar.

## Development

Requires Node.js `^24.22.3 || >=26.13.1`.

```sh
npm install
npm test          # build check plus the full suite
npm run build     # write lib/index.js and lib/client.js
npm run check     # fail if committed lib/ is stale
npm run watch     # rebuild the client half on source changes
```

`lib/` is committed build output. After changing `src/`, run `npm run build` and
include the rebuilt `lib/` in the change. The browser bundle is produced by
`scripts/build.mjs` and wrapped in DSH's module-loader registration envelope;
`react` is left external for DSH to provide. See
[docs/development.md](docs/development.md) for local installation, test suites,
and the release checklist.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/shortcuts.md](docs/shortcuts.md) | Every binding, why some defaults are desktop-only, and edge-case behaviour |
| [docs/design.md](docs/design.md) | Architecture, DSH integration points, and failure modes |
| [docs/development.md](docs/development.md) | Build, tests, local install, verification, and releasing |
| [docs/component-api.md](docs/component-api.md) | Chinese reference for the client components, service, slots, and shortcut contracts |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Contribution workflow and conventions |
| [CHANGELOG.md](CHANGELOG.md) | Version history |

## License

[MIT](LICENSE) © OZONGO
