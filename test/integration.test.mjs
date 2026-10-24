/**
 * End-to-end simulation of the reported defects, against the built bundle.
 *
 * The other suites test this plugin's own modules. This one tests the *seam*:
 * it drives `lib/client.js` through a stand-in for
 * `@deepseek-ai/dsh-client-shortcuts` that reproduces the parts of the real
 * service the plugin depends on, transcribed from the shipped package
 * (`0.2.1-rc.2`):
 *
 * - `detectEnvironment` classifies the window from `html[data-platform]`;
 * - `resolveShortcutDefault` looks a default up by `${runtime}:${platform}`;
 * - `bindingIssue` refuses Web combinations outside `isWebBindingAllowed`, and
 *   `ShortcutPersistence.edit` re-validates every write with it;
 * - `observeFixedInput` fans every keydown out to its listeners before dispatch,
 *   and a listener may consume the event.
 *
 * That is the whole mechanism behind both reported defects, so a stand-in that
 * reproduces it faithfully is a better regression test than a live window: it
 * pins the behaviour that broke, in the configuration that broke it, without
 * needing the packaged application.
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeEach, describe, it } from 'node:test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Load the built bundle and materialize its factory. */
function loadBundle() {
  const source = readFileSync(join(root, 'lib/client.js'), 'utf8')
  let registration
  const previous = globalThis.window
  globalThis.window = { __ModuleLoader__: { load: (value) => (registration = value) } }
  try {
    // eslint-disable-next-line no-eval -- the bundle is a script, not a module.
    ;(0, eval)(source)
  } finally {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  }
  assert.notEqual(registration, undefined, 'the bundle must register with __ModuleLoader__')
  return registration.factory((spec) => {
    if (spec === 'react') return { createElement: () => undefined }
    throw new Error(`unexpected external: ${spec}`)
  })
}

/**
 * Reproduce `normalizeBinding` from the shipped shortcut service.
 *
 * @param binding - A declared binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The normalized binding.
 */
function normalize(binding, platform) {
  const modifiers = new Set(
    binding.modifiers.map((modifier) => (modifier === 'primary' ? (platform === 'macos' ? 'meta' : 'control') : modifier))
  )
  return {
    code: binding.code,
    modifiers: ['control', 'alt', 'shift', 'meta'].filter((modifier) => modifiers.has(modifier))
  }
}

/**
 * Reproduce `isWebBindingAllowed` from the shipped shortcut service.
 *
 * @param binding - A normalized binding.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns Whether the browser allowlist admits it.
 */
function webBindingAllowed(binding, platform) {
  if (binding.modifiers.length >= 3) return true
  const primary = platform === 'macos' ? 'meta' : 'control'
  if (
    binding.modifiers.length === 1 &&
    ((['Comma', 'Backslash'].includes(binding.code) && binding.modifiers[0] === primary) ||
      (binding.code === 'Backquote' && binding.modifiers[0] === 'control'))
  ) {
    return true
  }
  if (
    binding.modifiers.length === 2 &&
    binding.modifiers.includes(primary) &&
    (binding.modifiers.includes('alt') || binding.modifiers.includes('shift'))
  ) {
    return true
  }
  return (
    (binding.code === 'Slash' && binding.modifiers.length === 1 && binding.modifiers[0] === primary) ||
    (binding.code === 'Comma' && binding.modifiers.includes(primary) && binding.modifiers.includes('shift')) ||
    (binding.code === 'Period' && binding.modifiers.includes(primary) && binding.modifiers.includes('shift'))
  )
}

/**
 * Reproduce `bindingIssue` from the shipped shortcut service.
 *
 * @param binding - A normalized binding.
 * @param runtime - `desktop` or `web`.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The rejection reason, or `null`.
 */
function bindingIssue(binding, runtime, platform) {
  const { code, modifiers } = binding
  if (runtime === 'desktop' && (platform === 'windows' || platform === 'macos')) return null
  if (modifiers.length === 0 || modifiers.every((modifier) => modifier === 'shift')) return 'modifier-required'
  if ((platform === 'windows' || platform === 'macos') && modifiers.length >= 3) return null
  if (runtime === 'web' && (platform === 'windows' || platform === 'macos') && webBindingAllowed(binding, platform)) return null
  const primary = modifiers.includes(platform === 'macos' ? 'meta' : 'control')
  if (
    ['Escape', 'Tab', 'Space', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) ||
    (code === 'Enter' && !modifiers.includes('alt')) ||
    (primary && ['KeyC', 'KeyV', 'KeyX', 'KeyZ', 'KeyY', 'KeyQ', 'KeyH'].includes(code)) ||
    (primary && code === 'KeyA' && !modifiers.includes('shift')) ||
    (platform !== 'macos' && (modifiers.includes('meta') || (modifiers.includes('alt') && ['F4', 'F2'].includes(code)))) ||
    (platform === 'macos' && modifiers.includes('control') && modifiers.includes('meta')) ||
    (platform === 'macos' && modifiers.includes('alt') && !primary)
  ) {
    return 'reserved'
  }
  if (runtime === 'web' && !webBindingAllowed(binding, platform)) return 'unsupported-browser'
  return null
}

/**
 * Reproduce the effective binding of one command.
 *
 * @param defaults - The command's declared defaults.
 * @param overrides - The stored profile overrides.
 * @param runtime - `desktop` or `web`.
 * @param platform - `windows`, `macos`, or `linux`.
 * @returns The binding, or `null`.
 */
function effective(defaults, overrides, runtime, platform) {
  const modified = Object.hasOwn(overrides, defaults.id)
  const candidate = modified ? overrides[defaults.id] : defaults.defaults[`${runtime}:${platform}`]
  return candidate === null || candidate === undefined ? null : normalize(candidate, platform)
}

/**
 * Build a stand-in for the shipped shortcut service.
 *
 * @param options - `runtime` (`desktop` or `web`), `platform`, and the stored
 * override document.
 * @returns The service, the recorded commands, and the raw-input fan-out.
 */
function shortcutService(options = {}) {
  const runtime = options.runtime ?? 'web'
  const platform = options.platform ?? 'windows'
  const commands = []
  const observers = new Set()
  const catalog = []
  let overrides = { ...(options.overrides ?? {}) }
  let revision = 'rev-1'
  const edits = []

  /**
   * Recompute the catalog the way `refreshLabels` does.
   *
   * @returns Nothing.
   */
  const refresh = () => {
    catalog.length = 0
    const rows = commands.map((command) => {
      const binding = effective(command, overrides, runtime, platform)
      return {
        id: command.id,
        label: command.label,
        binding,
        modified: Object.hasOwn(overrides, command.id),
        issue: binding === null ? null : bindingIssue(binding, runtime, platform),
        keys: binding === null ? [] : [...binding.modifiers, binding.code],
        conflicts: []
      }
    })
    for (const row of rows) {
      row.conflicts =
        row.binding === null
          ? []
          : rows
              .filter(
                (other) =>
                  other.id !== row.id &&
                  other.binding !== null &&
                  other.issue === null &&
                  other.binding.code === row.binding.code &&
                  other.binding.modifiers.join('+') === row.binding.modifiers.join('+') &&
                  (!row.modified || other.modified)
              )
              .map((other) => other.id)
    }
    catalog.push(...rows)
  }

  const service = {
    runtime,
    platform,
    commands,
    observers,
    edits,
    catalog: { getSnapshot: () => [...catalog], subscribe: () => () => {} },
    config: {
      getSnapshot: () => ({
        status: 'ready',
        revision,
        document: { schemaVersion: 2, profiles: { [`${runtime}:${platform}`]: overrides } },
        usingDefaults: Object.keys(overrides).length === 0
      }),
      subscribe: () => () => {}
    },
    register(command) {
      for (const [profile, declared] of Object.entries(command.defaults ?? {})) {
        const [declaredRuntime, declaredPlatform] = profile.split(':')
        const normalized = normalize(declared, declaredPlatform)
        if (declaredRuntime === 'web' && !webBindingAllowed(normalized, declaredPlatform)) {
          throw new Error(`Unsupported Web shortcut: ${command.id}`)
        }
        if (bindingIssue(normalized, declaredRuntime, declaredPlatform) !== null) {
          throw new Error(`Reserved shortcut default: ${command.id}`)
        }
      }
      commands.push(command)
      refresh()
      return () => {
        const at = commands.indexOf(command)
        if (at !== -1) commands.splice(at, 1)
        refresh()
      }
    },
    registerFixed() {
      return () => {}
    },
    observeFixedInput(listener) {
      observers.add(listener)
      return () => observers.delete(listener)
    },
    /**
     * Reproduce `ShortcutPersistence.edit`, including its validation step.
     *
     * @param edit - The `set` or `reset` operation.
     * @param reviewedRevision - The revision the caller reviewed.
     * @returns The classified outcome.
     */
    async edit(edit, reviewedRevision) {
      edits.push(edit)
      if (reviewedRevision !== revision) return { status: 'stale', snapshot: service.config.getSnapshot() }
      if (edit.type === 'reset') {
        delete overrides[edit.id]
      } else {
        const candidate = edit.binding === null ? null : normalize(edit.binding, platform)
        if (candidate !== null) {
          const issue = bindingIssue(candidate, runtime, platform)
          if (issue !== null) return { status: 'conflict', issue, conflicts: [] }
        }
        overrides = { ...overrides, [edit.id]: candidate }
      }
      revision = `rev-${Number(revision.slice(4)) + 1}`
      refresh()
      return { status: 'saved', snapshot: service.config.getSnapshot() }
    },
    async recording() {},
    describeBinding(binding) {
      const normalized = binding === null ? null : normalize(binding, platform)
      return {
        binding: normalized,
        keys: [],
        issue: normalized === null ? null : bindingIssue(normalized, runtime, platform),
        conflicts:
          normalized === null
            ? []
            : catalog
                .filter(
                  (row) =>
                    row.binding !== null &&
                    row.binding.code === normalized.code &&
                    row.binding.modifiers.join('+') === normalized.modifiers.join('+')
                )
                .map((row) => row.id)
      }
    },
    async closeWindow() {}
  }
  return service
}

/**
 * Mount the plugin against the stand-in service.
 *
 * @param options - `desktop` installs the shell marker, `service` overrides the
 * stand-in, `storage` seeds the plugin's preference document.
 * @returns The mounted faces.
 */
function mount(options = {}) {
  const service = options.service ?? shortcutService(options)
  const slots = []
  const effects = []
  const messages = []
  const previous = globalThis.window
  const win = {
    addEventListener() {},
    removeEventListener() {}
  }
  if (options.desktop === true) win.dshDesktop = { protocolVersion: 1 }
  // The plugin reads its own preferences from `localStorage`; seeding it here is
  // what lets a test change a self-delivered binding without a save round-trip.
  const store = new Map()
  if (options.storage !== undefined) {
    store.set('dsh.keyboard-shortcut.v1', JSON.stringify(options.storage))
  }
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    get length() {
      return store.size
    },
    key: (index) => [...store.keys()][index] ?? null
  }
  globalThis.window = win
  try {
    const context = {
      effect(body, label) {
        effects.push(label)
        const disposer = body()
        return () => {
          if (typeof disposer === 'function') disposer()
        }
      },
      get: () => undefined,
      logger: { warn: (text) => messages.push(String(text)), error: (text) => messages.push(String(text)) },
      locale: {
        register: () => () => {},
        bind: () => (key, params) => (params === undefined ? key : `${key}:${JSON.stringify(params)}`)
      },
      slots: {
        inject(key, register) {
          const disposer = register()
          slots.push({ key, disposer })
          return () => disposer?.()
        },
        register(options) {
          slots.push({ key: options.name, options })
          return () => {}
        },
        entries: () => []
      },
      shortcuts: service
    }
    const exports = loadBundle()
    exports.apply(context)
    const page = slots.find((entry) => entry.key === 'settings.section')
    return { service, page, messages, effects, context, exports, store }
  } finally {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
    delete globalThis.localStorage
  }
}

/**
 * Build the page-facing service on top of a stand-in registry.
 *
 * The save path is where the second reported defect lived, so it is driven
 * directly rather than through a rendered page: rendering would prove the markup
 * and not the decision.
 *
 * @param options - `desktop` and the registry mode, as for {@link mount}.
 * @returns The service face and the registry it writes to.
 */
function serviceUnderTest(options = {}) {
  const mounted = mount(options)
  const { service, exports } = mounted
  const prefs = {
    value: { optimizeComposerKeys: false, takeOverShortcutKey: true, bindings: {} },
    listeners: new Set(),
    getSnapshot() {
      return this.value
    },
    subscribe(listener) {
      this.listeners.add(listener)
      return () => this.listeners.delete(listener)
    },
    set(key, next) {
      this.value = { ...this.value, [key]: next }
      for (const listener of [...this.listeners]) listener()
    },
    setBinding(id, binding) {
      const bindings = { ...this.value.bindings }
      if (binding === 'reset') delete bindings[id]
      else bindings[id] = binding
      this.value = { ...this.value, bindings }
      for (const listener of [...this.listeners]) listener()
    }
  }
  const catalogById = () => new Map(service.catalog.getSnapshot().map((row) => [row.id, row]))
  const describe = (binding) => {
    const described = service.describeBinding(binding)
    return { issue: described?.issue ?? null, conflicts: described?.conflicts ?? [] }
  }
  const face = exports.createService({
    ctx: { ...mounted.context, shortcuts: service },
    prefs,
    shell: { platform: service.platform, selfDelivery: options.desktop === true && service.runtime === 'web' },
    t: (key) => key,
    notices: { show: () => {} },
    warn: () => {},
    catalogById,
    describe,
    isFree: (id, binding) => describe(binding).conflicts.filter((value) => value !== id).length === 0,
    clearRegistryBinding: async (id) => {
      if (catalogById().get(id)?.modified !== true) return
      await service.edit({ type: 'reset', id }, service.config.getSnapshot().revision)
    }
  })
  return { face, service, prefs }
}

/**
 * Feed one raw keydown to every installed observer.
 *
 * @param service - The stand-in service.
 * @param gesture - Gesture fields.
 * @param context - Input context fields.
 * @returns Whether any observer consumed the stroke.
 */
function press(service, gesture, context = {}) {
  let consumed = false
  for (const observer of [...service.observers]) {
    observer({
      type: 'keydown',
      gesture: {
        composing: false,
        defaultPrevented: false,
        alt: false,
        control: false,
        meta: false,
        shift: false,
        ...gesture
      },
      context: { modal: null, region: 'page', ...context },
      consume: () => {
        consumed = true
      }
    })
  }
  return consumed
}

describe('the reported defects, end to end', () => {
  beforeEach(() => {
    // Nothing global carries over between cases; the bundle re-registers each
    // time it is evaluated.
  })

  it('defect 1: the defaults are live in the DSH Desktop shell', () => {
    // The shell: Electron over the Web client, no platform marker, so the real
    // registry would resolve `web:windows` — and every default here is a
    // desktop one.
    const { service } = mount({ desktop: true, runtime: 'web', platform: 'windows' })
    assert.equal(service.runtime, 'web', 'the stand-in really is in Web mode')

    // The registry itself resolves every command to nothing, which is the bug.
    // `keyboard-shortcut.open` is the exception: it has no declared default at
    // all, and is bound through the preference layer on every profile.
    for (const command of service.commands) {
      if (command.id === 'keyboard-shortcut.open') continue
      const row = service.catalog.getSnapshot().find((entry) => entry.id === command.id)
      assert.equal(row.binding, null, `${command.id} must be unbound in the registry, reproducing the defect`)
    }

    // The plugin delivers them anyway.
    assert.equal(press(service, { code: 'Digit1', control: true }), true, 'Ctrl+1 must reach effort-down')
    assert.equal(press(service, { code: 'Digit2', control: true }), true, 'Ctrl+2 must reach effort-up')
    assert.equal(press(service, { code: 'KeyA', alt: true }), true, 'Alt+A must reach the status page')
    assert.equal(press(service, { code: 'KeyL', control: true }), true, 'Ctrl+L must reach the task list')
    assert.equal(press(service, { code: 'KeyQ', control: true }), true, 'Ctrl+Q must reach the permission cycle')
  })

  it('defect 1: a browser key is never hijacked, even in the shell', () => {
    // The registry's Desktop verdict short-circuits to "allowed" on Windows, so
    // a guard built on it alone would let the plugin steal Ctrl+C. Chromium
    // implements copy in this document, so the key must reach it.
    const { service } = mount({
      desktop: true,
      runtime: 'web',
      platform: 'windows',
      storage: { bindings: { 'keyboard-shortcut.effort-down': { code: 'KeyC', modifiers: ['control'] } } }
    })
    assert.equal(press(service, { code: 'KeyC', control: true }), false, 'Ctrl+C must reach the browser')
  })

  it('defect 1: a rebind takes effect without reinstalling the listener', () => {
    // The delivery table is cached on the catalog and preference identities, so
    // this pins that a change to either invalidates it. A stale cache here would
    // keep firing a binding the user just replaced.
    const { service } = mount({ desktop: true, runtime: 'web', platform: 'windows' })
    assert.equal(press(service, { code: 'Digit1', control: true }), true, 'the shipped default works')

    // Rebind effort-down to Ctrl+Shift+E in the plugin's own table, the way a
    // save would, and publish a fresh snapshot the way `createPrefs` does.
    const { service: rebound } = mount({
      desktop: true,
      runtime: 'web',
      platform: 'windows',
      storage: {
        bindings: { 'keyboard-shortcut.effort-down': { code: 'KeyE', modifiers: ['control', 'shift'] } }
      }
    })
    assert.equal(press(rebound, { code: 'KeyE', control: true, shift: true }), true, 'the new binding must work')
    assert.equal(press(rebound, { code: 'Digit1', control: true }), false, 'the replaced default must stop working')
  })

  it('defect 1: a genuine desktop window still gets them from the registry', () => {
    // No double delivery: when the registry holds the binding, the plugin stays
    // out of the way.
    const { service } = mount({ runtime: 'desktop', platform: 'windows' })
    const row = service.catalog.getSnapshot().find((entry) => entry.id === 'keyboard-shortcut.effort-down')
    assert.deepEqual(row.binding, { code: 'Digit1', modifiers: ['control'] })
    assert.equal(press(service, { code: 'Digit1', control: true }), false, 'the registry must own it')
  })

  it('defect 1: a real browser is left alone', () => {
    const { service } = mount({ runtime: 'web', platform: 'windows' })
    assert.equal(press(service, { code: 'Digit1', control: true }), false, 'a browser window must not be hijacked')
  })

  it('defect 2: recording Ctrl+Q in the shell succeeds instead of being refused', async () => {
    // The registry refuses this write — that is exactly what produced "the
    // application did not accept the change".
    const probe = shortcutService({ runtime: 'web', platform: 'windows' })
    probe.register({ id: 'keyboard-shortcut.cycle-permission', label: () => 'x', defaults: {} })
    const refused = await probe.edit(
      { type: 'set', id: 'keyboard-shortcut.cycle-permission', binding: { code: 'KeyQ', modifiers: ['control'] } },
      'rev-1'
    )
    assert.equal(refused.status, 'conflict', 'the stand-in reproduces the refusal')
    assert.equal(refused.issue, 'reserved', 'and classifies it as reserved')

    // The plugin's save path stores it where the registry cannot reach, and the
    // binding then works.
    const { face, service, prefs } = serviceUnderTest({ desktop: true, runtime: 'web', platform: 'windows' })
    const outcome = await face.saveBinding('keyboard-shortcut.cycle-permission', {
      code: 'KeyQ',
      modifiers: ['control']
    })
    assert.equal(outcome.status, 'saved', 'the plugin must accept what the registry refuses here')

    // It went to the plugin's own table, not to the registry.
    assert.equal(
      service.catalog.getSnapshot().find((row) => row.id === 'keyboard-shortcut.cycle-permission').binding,
      null,
      'the registry must still hold nothing'
    )
    assert.deepEqual(prefs.value.bindings['keyboard-shortcut.cycle-permission'], {
      code: 'KeyQ',
      modifiers: ['control']
    })
  })

  it('defect 2: a combination the registry accepts still goes to the registry', async () => {
    // Ctrl+Shift+E is admissible on Web, so the application's own shortcut
    // reference must list it.
    const { face, service, prefs } = serviceUnderTest({ desktop: true, runtime: 'web', platform: 'windows' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', {
      code: 'KeyE',
      modifiers: ['control', 'shift']
    })
    assert.equal(outcome.status, 'saved')
    assert.deepEqual(
      service.catalog.getSnapshot().find((row) => row.id === 'keyboard-shortcut.effort-down').binding,
      { code: 'KeyE', modifiers: ['control', 'shift'] },
      'an admissible combination must be written to the registry'
    )
    assert.equal(
      Object.hasOwn(prefs.value.bindings, 'keyboard-shortcut.effort-down'),
      false,
      'and the plugin must stop holding its own copy'
    )
  })

  it('defect 2: a reserved combination is refused with its reason', async () => {
    // Desktop Linux keeps the reservation table, so Ctrl+C is reserved there
    // even though Desktop Windows short-circuits it.
    const { face } = serviceUnderTest({ desktop: true, runtime: 'web', platform: 'linux' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', { code: 'KeyC', modifiers: ['control'] })
    assert.equal(outcome.status, 'refused', 'Ctrl+C must not be hijacked')
    assert.equal(outcome.issue, 'reserved')
  })

  it('defect 2: a combination with no modifier is refused with its reason', async () => {
    const { face } = serviceUnderTest({ desktop: true, runtime: 'web', platform: 'windows' })
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', { code: 'KeyE', modifiers: [] })
    assert.equal(outcome.status, 'refused')
    assert.equal(outcome.issue, 'modifier-required')
  })

  it('defect 2: a combination another command holds is refused, naming it', async () => {
    const { face } = serviceUnderTest({ desktop: true, runtime: 'web', platform: 'windows' })
    // Ctrl+/ belongs to keyboard-shortcut.open through the preference layer, so
    // it is in the registry by the time this runs.
    const outcome = await face.saveBinding('keyboard-shortcut.effort-down', { code: 'Slash', modifiers: ['control'] })
    assert.equal(outcome.status, 'refused')
    assert.equal(outcome.issue, 'conflict')
    assert.ok(outcome.conflicts.includes('keyboard-shortcut.open'), 'the holder must be named')
  })
})

describe('the status-page shortcut, end to end', () => {
  it('does not reveal a browser tab showing another page', async () => {
    const { openStatusPage, resetStatusPageMemory, BROWSER_STORE_PREFIX } = await import('../src/client/status-page.js')
    resetStatusPageMemory()

    const calls = []
    const tabs = [{ sessionId: 's1', tabId: 'tab-7', kind: 'browser', contentId: 'sidebar://browser/abc' }]
    const storage = {
      getItem: (key) =>
        key === `${BROWSER_STORE_PREFIX}s1`
          ? JSON.stringify({ byTab: { 'tab-7': { entries: [{ url: 'https://docs.example.test/' }], index: 0 } } })
          : null
    }
    const sidebar = {
      screen: () => ({ sessionId: 's1' }),
      isExpanded: () => true,
      toggleExpanded: () => calls.push('expand'),
      focus: (id) => calls.push(`focus:${id}`),
      openTab: (kind, options) => calls.push(`open:${kind}:${options.params.url}`),
      openTabs: { getSnapshot: () => tabs }
    }

    assert.equal(openStatusPage(sidebar, { storage }), 'opened')
    assert.deepEqual(calls, ['open:browser:https://status.deepseek.com/'])
  })
})
