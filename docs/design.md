# Design

This document explains how `dsh-keyboard-shortcut` is built and why each
integration is shaped the way it is. It assumes familiarity with DSH's plugin
model: a Cordis tree of Loader rows, a Host half and a browser half per client
plugin, and slots as the sanctioned way for one plugin to add UI to another's
surface.

## Goals and non-goals

**Goals**

1. Add a Keyboard Shortcuts page to the Settings panel that matches the shipped
   pages in layout and behaviour.
2. Reuse DSH's own machinery wherever it exists, so the plugin cannot drift from
   the features it drives.
3. Keep every integration survivable: if an interface the plugin reads changes
   shape, the feature disappears and the rest of the GUI keeps working.
4. Ship every shortcut as an ordinary, rebindable DSH command.

**Non-goals**

- Reimplementing the shortcut recorder, the permission picker, the model
  selector, or the turn rail.
- Owning any state the Host already owns. The plugin stores two booleans and
  nothing else.
- Supporting environments DSH itself cannot deliver a combination to.

## Package shape

```
dsh-keyboard-shortcut/
├── package.json          dsh.bundle.patch + dsh.client declarations
├── cordis.patch.yml      the one Host Loader row
├── src/host/index.js     empty apply (see below)
├── src/client/           the browser half, one module per integration
├── lib/                  build output, committed
└── test/                 unit, activation, integration, and manifest tests
```

### Why an empty Host half

A browser half is not loaded on its own. `@deepseek-ai/dsh-client-modules`
discovers browser halves by scanning the live Loader entries and reading each
enabled entry's `dsh.client` declaration. A package with no Host row is never
scanned, so its `client.js` is never served and never registered as a factory.

`src/host/index.js` is therefore a deliberate no-op that gives the package that
row. It owns no service, no Remote, and no configuration schema.

### Why the client bundle is wrapped

The browser kernel does not load plugin code as an ES module. Each served bundle
must call `window.__ModuleLoader__.load({id, factory})` while it executes; the
kernel records the registration and runs the factory later, when the module is
first materialized. Everything a bundle does at module scope must therefore be
inside the factory closure — which is what `scripts/build.mjs` produces.

`react` is the only external. Bundling a second copy would break hooks; the
kernel's platform table already provides one.

### Why preferences are not in the Host settings document

DSH's usual home for a feature preference is the Host settings document, reached
through `ctx.configForms.get(entryId)`. That requires the owning package to have
a Host row carrying a configuration schema, because the schema is what the Host
serves and what the settings mirror projects.

Both preferences here are properties of *this browser's* keyboard, and the key
bindings they sit beside are already device-local (`localStorage` on Web,
`userData/keybindings.json` under Electron). Keeping the switches in the same
place means one device's choice cannot rewrite another's, and it keeps the Host
half a true no-op.

The cost is explicit: a profile reset that clears site data resets the switches.

## The nine integrations

Each integration reads an interface owned by another package. Those interfaces
are catalogued here with the reason each is used and what happens when it is
absent.

### 1. The settings page — `settings.section`

**Interface used.** `ctx.slots.inject('settings.section', …)` with a registration
carrying `id`, `order`, `label`, and a component. The component receives the
section's owner props, whose only member is `close`.

**Why it is enough.** The section ledger is the sanctioned additive seat, and
`replaceRisk` is `none`: a fresh id is added beside the shipped entries rather
than replacing one. The page renders in the panel's content column, so it
inherits the shell's scrolling, geometry, and background.

**Styling.** The page follows the shipped General-settings skeleton: an 18px
page title, 13px group headings, and one rounded card per group
(`--dsw-alias-settings-card-stroke`, `--dsw-alias-settings-card-fill`,
`--dsw-radius-xl`) with a hairline `--dsw-alias-border-l2` divider between rows.
It reads every colour from the theme tokens, so it follows light, dark, and any
skin without plugin-specific overrides.

**Search, disclosure and feedback.** The read-only application-shortcut
reference is long and starts collapsed behind a disclosure button carrying its
count. A search field above the sections filters all three lists (owned, fixed,
reference) by label, presented keys, aliases and command id, and opens the
reference while a query is active so a match cannot stay hidden. A command with
no default on this device is explained by a note above the list; the header
carries the customised count. The whole row is a button for pointer users (the
visible Change label is its caption), the recorder shows the record hint, moves
focus to Cancel and returns focus to the row when it closes, and save feedback
is rendered in the row that changed rather than at the bottom of the page.
Conflicts name the holding command's catalog label, and both refusal shapes —
`status: 'conflict'` from persistence and
`{status: 'refused', issue: 'conflict'}` from the page's pre-check — produce the
same sentence.

**Conflict hints.** A row that holds a combination another command also holds
warns about it. The page asks the shortcut service to describe the binding
rather than reading the row's own `conflicts` field, because that field is
computed against the *committed* configuration while the hint must also be
right for a binding the user is about to save. `describeBinding` answers for an
arbitrary candidate, so it lists every command that holds the combination —
including the row itself, whose binding trivially overlaps its own. The page
therefore drops its own id before rendering, exactly as the shipped shortcut
editor does; without that filter every row accuses itself.

DSH 0.4.0 also publishes fixed actions (`fixed.slash`, `fontSize.increase`, …)
through `ctx.shortcuts.fixedCatalog` and includes their ids in
`describeBinding().conflicts`. The page subscribes to that catalog, exposes its
rows only as read-only reference entries, and uses their labels when naming a
fixed-action conflict.

**Absent interface.** `ctx.slots` is injected, so the page cannot be missing
while the plugin is mounted.

### 2. The navigation glyph — `settings.section.icon`

**Interface used.** `ctx.slots.inject('settings.section.icon', …)` with a
registration whose `id` is the section id, and a component that returns the
glyph. The shell renders it inside the navigation row's own icon container and
passes `{ size, active }`; the shell's hardcoded `navIcon(id)` switch remains the
`fallback` for any section that registers nothing.

**Why the slot replaced a DOM patch.** Until DSH 0.3.0 the section registration
carried no icon field, the shell's ledger projection had none, and its `navIcon`
switch was module-private — so the only way to keep this plugin's row from
showing a second gear was to patch the rendered DOM: mark the row's `<button>`
with a `data-*` attribute and paint a CSS `::before` mask over the gear. That
worked, but it depended on the shell's class-name fragments, its panel attribute,
and the ledger's sort order, and it had to leave its mark and stylesheet behind
rather than fight React over a node it owns. The icon slot removes every one of
those dependencies; the module, its selectors, and its `MutationObserver` are
gone.

**The glyph.** `src/client/icons.js` draws a keyboard in the product icon
language: a 16×16 `viewBox`, `fill="none"`, `currentColor` strokes, round joins,
and the 1.3 "Medium" stroke width, so it sits beside the shipped gear, user,
data, agent-preset and archive glyphs. It is a plain function component using
`createElement`, with no React APIs beyond that.

**Absent interface.** The registration is made through `ctx.slots.inject`, which
waits for the shell to declare the slot. In a composition whose Settings shell
never mounts, the injection simply never resolves and the rest of the plugin is
unaffected — there is no row to put a glyph on anyway.

### 3. Ctrl+/ — the shortcut preference layer

**The gap.** The built-in shortcut reference registers `shortcuts.open` with
<kbd>Ctrl</kbd>+<kbd>/</kbd> as its default on every device profile. Two commands
cannot both default to one combination — the registry rejects the second
registration — and a command's `resolve` is owned by whoever registered it, so
the built-in cannot be redirected in place.

**The supported route.** The preference layer, which is what the shipped
shortcut editor itself writes. `src/client/open-settings.js`:

1. clears `shortcuts.open` with an explicit `null` override, then
2. gives this plugin's command the same combination with an explicit override.

Both are ordinary user-level overrides: they appear in the shortcut reference as
customised rows, and "Restore default" on either row undoes them. The order
matters — claiming the combination first would be rejected as a conflict — and
each step re-reads the revision the previous one produced, retrying on `stale`
so a concurrent writer is not fought.

**When nothing is written.** If the user has already customised
`shortcuts.open` themselves, the reconciliation reports `skipped` and leaves it
alone. If the plugin's own switch is off, it restores both defaults instead.

**Why the write is retried at startup.** The built-in command is registered by
another plugin and the catalog only populates once the shortcut service has read
its configuration, so neither may exist when this plugin mounts. The
reconciliation polls until both are present, with a bounded attempt count, and
logs once if it gives up. DSH 0.4.0 registers `shortcuts.open` inside the
`shell.overlay` injection, so it can arrive after this plugin; the plugin treats
the missing built-in as not-ready, keeps polling, and subscribes to
`ctx.shortcuts.catalog` so a late built-in is explicitly cleared instead of
leaving two commands contesting the key.

**Modals.** `keyboard-shortcut.open` declares the same
`modals: ['settings', 'shortcuts']` as the built-in command. In the shortcut
reference modal it closes that dialog (via a synthetic Escape handled by DSH's
modal layer, with the dialog's close button as fallback) instead of stacking
Settings on top; in Settings it switches to this section; other modals block it.

**Opening the page.** DSH 0.4.0 provides the public `settingsNavigation` service:
`ctx.get('settingsNavigation').open({ section: 'keyboard-shortcut' })`. The
plugin uses it directly. The older `sidebar.settings` store handle and DOM
navigation-row click were private shapes and are gone in this 0.4.x-only
release.

### 4. Permission cycling — the process catalog plus a slash command

**Why the mode list is read, never hardcoded.** Permission modes are *preset
keys* from the Host plugin's `presets` configuration table, not a closed enum.
The shipped bundles happen to define `read-only`, `workspace-write`, and
`danger-full-access`, which makes the set look fixed, but the table is deployment
data: a profile may rename, add, or remove entries, and
`dsh-permission-presets` publishes a reserved `auto` entry while an Auto-review
integration is mounted. The plugin therefore reads the live catalog and steps
through whatever it advertises — which is what makes it follow a plugin that
changes the list.

| Fact | Source |
|---|---|
| Available modes | `ctx.get('remote:permissionPresets').catalog()` |
| Whether that list changed | `ctx.get('remote').$on('permission-presets/catalog-changed')` |
| Whether the Host connection changed | `ctx.get('connection').generation.subscribe(…)` |
| Current mode of one session | the session's `permissions` projection |
| Applying a mode | `session.command('/permission <preset>')` |

**Why a command rather than a setter.** DSH 0.4.0 also exposes a `permissionPresets.set`
Remote, but its shipped current-session picker still applies a mode by running
the Host's `/permission` slash command, and this plugin does the same, which
keeps validation and the durable `permission/preset` event in one place.

**Subscription before first read.** The invalidation event is payload-free — it
says "re-read", not what changed — so a notification landing during the initial
fetch would otherwise be lost and the reader would serve a stale list forever.

**Cycle semantics.** The cycle wraps. A session sitting on an unlisted value
(`custom`, or a preset the Host has since removed) advances to the first option
rather than stalling. The target is validated against the catalog before
submission, because the command result reports whether the command *matched*, not
whether the preset was valid.

**Risk presets and connection generations.** DSH 0.4.0 asks for explicit risk
confirmation for `danger-full-access` and `auto` in its permission pickers, but
the Host's `/permission <preset>` command executes directly and the shipped
picker itself writes through that command. The shortcut therefore applies every
advertised preset, including those two, without duplicating the picker's
UI-only confirmation. The reader also drops its cached options and reloads on a
`connection.generation` change, matching the shipped directory.

**Absent interface.** A deployment without the Remote namespace yields a reader
that reports "unavailable" instead of throwing. This is load-bearing: an earlier
revision dereferenced the namespace during activation, which threw, left a failed
fiber, and silently removed *every* registration in the plugin.
`test/activation.test.mjs` now guards against that class of defect by mounting
the plugin with only its declared services present.

### 5. Reasoning effort — the shared per-session directory

**Where levels come from.** A model advertises its reasoning levels as an
*array* (`model.reasoning.efforts`), and that array order *is* the escalation
order — for the pi-ai adapter it is a subsequence of
`[off, minimal, low, medium, high, xhigh, max]`, filtered by which levels the
deployment declared. Nothing downstream sorts or ranks it, and DSH publishes no
notion of a numeric level or a step helper, so the array is the only ordering
that exists and stepping is this plugin's job.

**Why the shared directory rather than the Remote.** The composer's model seat
and this plugin both need the same answer, and `ctx.get('modelDirectories')` is
the per-session object the seat itself renders from. Reading and writing through it
means the shortcut and the on-screen picker cannot disagree — a direct
`ctx.remote.session.selectModel` call would bypass the seat's spinner and its
optimistic state.

**Clamping, not wrapping.** Steps clamp at both ends. Wrapping would be actively
misleading at the top: the next level past the maximum is usually `off`, so a
wrap would silently turn reasoning *off* when the user asked for more. An unknown
or absent current level is treated as sitting before the first one, so the first
press both establishes a concrete level and moves in the pressed direction.

**Absent interface.** `modelDirectories` is read through `ctx.get`, and the
command reports "unavailable" when it is absent. DSH 0.4.0 lets a `continuable`
subagent select its own model and effort; `one-shot` and unknown addressed
modes are still refused because their selection belongs to the parent.

### 6. Prompt navigation — the turn rail

**What exists.** DSH's Chat view renders a turn rail: one fixed-pitch mark per
turn, anchored at that turn's first human prompt, where activating a mark pages
history in and lands on the turn. That logic — paging unloaded turns, measuring
the landing, compensating scroll — lives inside the Chat view and is exposed
through no service.

**What the plugin does.** It presses the rail's own marks. Nothing is
re-implemented: the shortcut activates the same buttons a pointer would.

**Why the rail is virtualized.** The rail mounts only the marks near the current
reading position plus an overscan margin, so the neighbouring turn is normally
mounted and the common case is a single click. When the target is outside the
mounted window the module scrolls the rail's own scroller to bring it in — mark
positions are a fixed pitch, so the offset is computed rather than measured, as
the target is not in the DOM to measure — then retries over a bounded number of
animation frames.

**Scoping.** Several conversation surfaces can be mounted at once (the main view
and any right-sidebar chat tabs), each with its own rail. The rail inside the
active conversation region is preferred; the first rail found is the fallback so
the shortcut still works in layouts whose markers the module does not recognise.

**Fallback.** A layout with no usable rail scrolls the transcript to the
neighbouring turn row, which carries its turn number. That path also supplies the
"no input in that direction" answer the rail cannot give, because the rail only
knows the marks it has mounted.

**Terminals and modals.** Both are excluded: a modal owns the keyboard, and a
terminal owns <kbd>PgUp</kbd>/<kbd>PgDn</kbd> for its own scrollback.

**Read raw, not registered.** Page Up and Page Down carry no modifier, which the
shortcut service rejects for an *editable* command outside Desktop Windows and
macOS (`modifier-required`), so a configurable command cannot carry them. A fixed
action cannot either: `registerFixed` normalizes every declared binding through
`normalizeBinding`, whose accepted set is `KeyA`–`KeyZ`, `Digit0`–`Digit9`,
`F1`–`F24` plus a fixed table of named keys that omits the page keys. It throws
`Unsupported shortcut code: PageUp` before the binding is ever stored.

The plugin therefore never asks the registry to hold these keys. It subscribes
with `observeFixedInput`, which the keyboard layer feeds **every** window keydown
before DSH's own dispatch — registration plays no part in whether the observer
fires, so an unmodifiable key still reaches the plugin. The cost is honest and
visible: no catalog row, no rebinding, no entry in DSH's shortcut reference, and
the settings page has to draw the two rows from a local table.

A future DSH that widens the code whitelist should switch to `registerFixed` and
delete the local table; one that publishes a "go to turn" service should call
that service and delete the DOM work here.

### 7. The composer remap — a modifier rewrite

**The gap.** The composer owns a Lexical keymap whose Enter command branches on
the event's modifier flags:

| Stroke | Stock meaning |
|---|---|
| `Enter` | Send — Queue while busy, Steer when steering |
| `Ctrl`/`Cmd`+`Enter` | The *complementary* Queue/Steer action |
| `Shift`+`Enter` | Line break |

That command is registered on the Lexical editor instance, which no outside
plugin can reach, and the shortcut service reserves every Enter chord except
<kbd>Alt</kbd>+<kbd>Enter</kbd>.

**The approach.** The handler reads the event's own flags, so the plugin rewrites
those flags in place, in the capture phase, and lets the event continue
untouched. The three roles rotate:

| Stroke | With the option on | Flags written |
|---|---|---|
| `Enter` | Line break | `shiftKey = true` |
| `Ctrl`/`Cmd`+`Enter` | Send | all three cleared |
| `Shift`+`Enter` | Complementary Queue/Steer | `ctrlKey = true` |

**Why rewriting rather than intercepting.** The line-break case settles it. The
command returns "not handled" for a shifted Enter, which hands the stroke back to
the browser for its own insertion. Because the original event is still the real,
trusted one, that default action happens normally. A module that swallowed the
key and synthesised a replacement could not reproduce it — untrusted events have
no default action — so the line break would have to be faked through a
`beforeinput` event or `execCommand`, both of which fight the editor instead of
using it.

Rewriting is also confined: one event object, three properties, no
`preventDefault`, no `stopPropagation`, and the browser's own record of which
keys are down is untouched, so nothing downstream misreads the gesture.

**When it stands down.** The option being off, a non-Enter key, IME composition,
a target outside the composer, an inert subtree, an open slash/mention menu
(where Enter must settle the highlighted candidate, so DSH's own arbitration must
see the untouched stroke), or an <kbd>Alt</kbd> or <kbd>Ctrl</kbd>+<kbd>Meta</kbd>
combination (which the stock command already maps to "consume and do nothing").

**Failure mode, stated plainly.** If a future DSH moves the Enter decision out of
a DOM event — to an accelerator registered with the desktop keyboard bridge, say
— the rewritten flags would no longer be the input the composer reads and the
option would stop having an effect. The module detects nothing and breaks nothing
in that case; it simply stops mattering.

### 8. The status page — `sidebarRight` plus its tab inventory

**Interface used.** `ctx.get('sidebarRight')` for `openTab`, `focus`,
`isExpanded`, `toggleExpanded`, and `openTabs`. The sidebar face is *reflect*
provided, not injected, so it is read at keypress time; a composition whose
sidebar was never mounted simply reports that instead of failing to load.

**What exists.** The sidebar browser registers its tab type with
`multiple: true`, which is what lets a user keep several pages open side by side.
That flag also decides the tab address: the sidebar builds
`` `${pageAddress(kind)}/${randomUUID()}` `` for a multiple type and the bare
`pageAddress(kind)` otherwise, and its store deduplicates only on the bare
address. Opening through the sidebar's own API therefore always mints a new tab —
by design, and there is no per-address lookup on the public face.

**What the plugin does.** It reads the tab inventory — the flat list of
`{sessionId, tabId, kind, contentId}` the sidebar publishes — keeps the browser
tabs belonging to the session on screen, and asks which of them is *showing the
status page*. Only when none is does it open a tab at the status URL. Because
`focus` is a no-op for a tab the user cannot see, a collapsed column is expanded
first.

**Why the page decides, not the tab.** An earlier revision reused any browser
tab in the session, which produced the reported defect: with a documentation page
in the sidebar, the key brought that page back instead of opening the status page.
A tab's identity says nothing about what it is displaying — the user may have
navigated it anywhere since — and pointing an existing tab at the status page
would throw away whatever they were reading. So a tab showing another address is
left alone and a new one is opened beside it.

**How the address is read.** The inventory's `contentId` is
`sidebar://browser/<uuid>`, an address of the *tab*, not of the page inside it.
The page's address lives in the browser tab type's own persisted store
(`dsh.sidebar-browser.v1.<sessionId>`, written on every navigation), which is a
private shape rather than a contract. The reader reports "unknown" when it is
missing or shaped differently, and an unknown address is not treated as the
status page: only the tab this plugin opened, and only until its first navigation
lands, is reused on that basis.

**Why the tab must belong to the on-screen session.** The inventory spans every
session, and the sidebar's `focus` only reaches tabs in the mounted layout. A tab
from another session would look like a hit and then do nothing, so it is skipped
and a tab is opened instead.

**Why not `openResource`.** That path accepts only `dsh-resource://` addresses
and throws for a page kind. The page-dedup branch of the sidebar's store *would*
reveal the existing browser page, but it carries no `params`, so it cannot also
set the URL — the shortcut needs both, which is why the lookup is done here.

**Failure mode, stated plainly.** If a future sidebar stops publishing the tab
inventory, or renames the browser kind, the lookup finds nothing and every press
opens a tab. If it stops persisting page addresses, the plugin falls back to the
tab it opened last and otherwise opens a new one. Both degrade to something
usable rather than to nothing.

### 9. The task list — clicking the panel header

**What exists.** DSH renders the checklist above the composer from the `todos`
session projection, and the collapsed state lives in a `useState` inside the panel
component. Nothing is published: no store, no handle, no command. The header
button is the only control that exists, and it carries the `aria-expanded` state
the panel's own chevron follows.

**What the plugin does.** It finds the panel and presses its header button, which
is exactly what a click does. The panel is looked up in the composer region when
that region is marked, so a second conversation surface — a sidebar chat tab —
cannot be toggled by mistake, with the first panel as a fallback.

**Why a missing panel is not an error.** DSH renders nothing at all for an empty
projection, so an absent panel is the "this session has no task list" case. The
shortcut reports that rather than pretending to have toggled something.

**Failure mode, stated plainly.** If a future DSH moves the collapsed state out
of the component — into a store, or onto the projection — this module would keep
clicking a header that no longer exists, find nothing, and report an empty list.
The remedy is the same as for the other DOM-layer integrations: call the service
that replaces the click and delete the query.

## The Desktop classification this plugin no longer needs

Up to DSH 0.2.1, `@deepseek-ai/dsh-client-shortcuts` classified its window from a
single marker, `document.documentElement.dataset.platform`, and the packaged DSH
Desktop shell published none: the marker would have activated a native keyboard
bridge that shell did not provide, and the service constructor throws without
one. A real desktop application was therefore classified `web:<os>`, which broke
this plugin twice — its `desktop:*` defaults never resolved, and recording one of
those combinations was refused as `unsupported-browser` or `reserved`.

The plugin answered that by classifying the window itself and delivering the
affected combinations from raw keydown events: a fallback binding table, a
transcribed copy of the registry's reservation rules, a delivery table rebuilt on
every catalog change, and a settings page that explained which rows were held by
the plugin instead of the registry.

DSH 0.3.0 marks the document from its preload and provides the native keyboard
bridge, so the registry classifies the window correctly, resolves the `desktop:*`
defaults, validates and stores every edit itself, and dispatches the key natively.
All of that machinery is gone — `shell.js`, `deliver.js`, the fallback table, the
reservation mirror, and the DOM navigation patch. What remains is one writer and
one dispatcher, the registry, which is also the state this document's goals
always preferred.

The one thing the plugin still reads for itself is the device profile
(`src/client/platform.js`), because it decides how a recorded binding is ordered
and how keycaps read. It mirrors the registry's own derivation and nothing else.

## Failure policy

Every integration degrades toward "the feature disappears", never toward "the GUI
breaks".

- **Activation** dereferences only injected services at mount time. Everything
  else goes through `ctx.get` at the moment it is needed, and each command
  reports "unavailable" when its dependency is absent. This is what lets the
  plugin load in a deployment with no model selector, no permission presets, or
  no turn navigator.
- **Command registration** is individually guarded. A conflicting default is a
  deployment fact, not a bug in this package, so that one command is skipped and
  logged while every other contribution stays available.
- **Actions** never throw into the keyboard dispatcher. A failure shows a notice
  or stays silent.
- **Other plugins' registrations** are read defensively. A plugin that reads
  another's registration must degrade to "feature unavailable", never to a broken
  page.

## Testing

| Suite | What it covers |
|---|---|
| `test/prefs.test.mjs` | The preference store under absent, throwing, and unreadable storage |
| `test/composer-keys.test.mjs` | The gesture table and the property rewrite, including a non-extensible event |
| `test/bindings.test.mjs` | The declared defaults, the device profile, and binding normalization |
| `test/locales.test.mjs` | Key-set parity and placeholder parity between languages |
| `test/manifest.test.mjs` | Every packaging fact the kernel validates, plus the DSH release range |
| `test/activation.test.mjs` | That `apply` survives a context carrying only its declared services, and the slot registrations |
| `test/status-page.test.mjs` | The reuse rule: an open browser tab is revealed, a foreign session's tab is not |
| `test/todo-toggle.test.mjs` | Panel selection and the empty-list answer |
| `test/settings-page.test.mjs` | The page's rendered markup, its refusal messages, and its stylesheet lifetime |
| `test/integration.test.mjs` | The plugin against a transcribed 0.4.0 registry: defaults, two-key chords, fixed conflicts, saves, refusals, and a stale write |

`test/activation.test.mjs` exists because the most expensive defect found during
development was an activation-time throw that removed every registration at once
while the Host reported the row `active`. It mounts the plugin against a fake
context that deliberately withholds everything not in the `inject` list, which is
what a real first mount looks like.

`test/manifest.test.mjs` reproduces the kernel's own manifest checks — platform,
`exports["./client"]` shape, file existence, and the ModuleLoader envelope — so a
packaging mistake is caught before it is blamed on the live graph. It also pins
`engines.dsh`, because that field is the only thing that makes DSH refuse a
plugin it cannot host, and its absence is silent.

## Versioning

The package follows [Semantic Versioning](https://semver.org/).

- **Major** — a change that requires a different DSH release, or that removes or
  renames a preference key or command id.
- **Minor** — a new shortcut, a new preference, or a new settings section.
- **Patch** — behaviour fixes that do not change any identifier a user or another
  plugin can depend on.

Identifiers users can depend on, and which therefore require a major or minor
bump to change: command ids (`keyboard-shortcut.*`), the section id
(`keyboard-shortcut`), the storage key (`dsh.keyboard-shortcut.v1`), and the
locale namespace (`keyboard-shortcut`).

`engines.dsh` is the supported requirement declaration: DSH evaluates it before
anything else and refuses a plugin whose range does not accept the running
release. The range is a caret on the release the plugin was verified against, so
a new minor line is a deliberate, visible decision rather than an accident of a
`<` bound that a prerelease can slip through.
