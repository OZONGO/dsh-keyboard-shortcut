# AGENTS.md

Notes for coding agents. The human-facing process docs are
[CONTRIBUTING.md](CONTRIBUTING.md) and [docs/development.md](docs/development.md);
this file carries only what is easy to get wrong cold.

## Commands

```sh
npm run build                    # writes lib/index.js + lib/client.js, prints a digest per artifact
npm run check                    # fails if committed lib/ is not what the sources build
npm test                         # build check + the whole suite (node --test, no framework)
npm run test:unit                # the suite only
node --test test/prefs.test.mjs  # a single file
npm run watch                    # rebuild the client half on source change
```

## lib/ is committed build output — rebuild it, never edit it

DSH loads `lib/client.js` directly, and the install paths that matter (a `file:`
dependency, a tarball) copy the package instead of re-resolving it, so a stale
`lib/` is the most common cause of "my change did nothing". After changing
`src/`, run `npm run build` and commit the updated `lib/` in the same change.
`npm run check` compares bytes, so a CRLF conversion or a hand edit fails it.

## Tests: extend the matching suite, don't add a parallel one

Every file in `test/` pins a specific defect class. `test/activation.test.mjs`
mounts against a context that withholds everything outside `inject` — add a case
there whenever the plugin needs a new service at mount. `test/manifest.test.mjs`
reproduces the client-module kernel's packaging checks — extend it when the
package layout changes. `test/integration.test.mjs` covers behaviour that depends on how DSH
classifies the window; its stand-in re-implements parts of the upstream
@deepseek-ai/dsh-client-shortcuts package, so a failure there is a real
compatibility break, not a stale mock. The full per-suite table is in
[docs/development.md](docs/development.md). A bug fix comes with the test that
would have caught it.

## Conventions (this repo has no linter)

- Comments explain why, not what. Every module that reads another package's
  interface opens with a docblock naming the interface, its owner, why no
  supported alternative exists, and the failure mode.
- Nothing throws into a user's session: dereference only injected services,
  reach everything else defensively, degrade the one feature, log through
  the Cordis logger.
- JSDoc with `@param` and `@returns` on every exported symbol — the type
  declarations are generated from them.
- No new runtime dependencies: the browser half runs on React (a peer) and
  nothing else.

## Documentation is part of the change

Every change to behaviour, a default, an interface, module layout, or the package
shape must update the documentation that describes it in the same change — a
change that leaves any document stale or contradicted is not done. Check the
README pair and `docs/` for statements the change makes false, update them, and
add a section when no existing document covers the changed contract. Treat a
missing documentation update like a failing test.

## Definition of done

- `npm test` green and the rebuilt `lib/` committed with the change.
- Docs updated to match: `README.md` and `README.zh-CN.md` (both languages),
  `docs/shortcuts.md` for any binding change, `docs/design.md` for
  architectural ones.
- A `CHANGELOG.md` entry under `Unreleased` (Keep a Changelog).
- Commit messages use Conventional Commits — `feat:`, `fix:`, `docs:`, `test:`,
  `chore:`, as the whole history does.

## Verifying against a running DSH

Unit tests cannot see other plugins. `dsh plugin --profile <profile> add
file:<absolute path>` installs into a profile (the CLI owns the profile manifest;
hand edits are overwritten on recompose), but a `file:` dependency is **copied,
not linked** — after `npm run build`, copy `lib/*.js` into the installed package
under the profile, then toggle the bundle off and on in Settings → Plugins to
recompose. The copy steps and Inspect-provider checks:
[docs/development.md](docs/development.md).

Releasing, and the identifiers whose change requires a major version (command
ids `keyboard-shortcut.*`, the section id, the storage key, the locale
namespace): [docs/development.md](docs/development.md).

## Untracked development aids

`.ref/` and `.tools/` are gitignored local aids, never published. Exclude them
from searches: `.tools/` contains a path with a trailing dot that Windows file
APIs cannot resolve, so a repo-wide ripgrep or glob scan of this checkout fails
with an IO error until they are excluded.
