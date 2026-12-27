/**
 * dsh-keyboard-shortcut — browser half.
 * GENERATED FILE — do not edit. Source lives in src/client/; run `npm run build`.
 */
window.__ModuleLoader__.load({
  id: "dsh-keyboard-shortcut",
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

    // src/client/index.js
    var index_exports = {};
    __export(index_exports, {
      NAV_KEYS: () => NAV_KEYS,
      OWNED_COMMANDS: () => OWNED_COMMANDS,
      apply: () => apply,
      createService: () => createService,
      inject: () => inject
    });
    module.exports = __toCommonJS(index_exports);

    // src/client/locales.js
    var NS = "keyboard-shortcut";
    var en = {
      // Navigation and page chrome.
      "nav.title": "Keyboard shortcuts",
      "page.title": "Keyboard shortcuts",
      "page.description": "Manage the shortcuts this plugin adds and how the composer responds to Enter.",
      "page.modified": "{count} customised",
      // Search.
      "search.placeholder": "Search commands or keys",
      "search.label": "Search shortcuts",
      "search.clear": "Clear search",
      "search.results": "{count} shortcuts found",
      "search.empty": "No shortcut matches this search.",
      // Sections.
      "section.plugin.title": "Plugin shortcuts",
      "section.plugin.description": "Shortcuts this plugin adds. Click a row or Change, then press a new combination.",
      "section.plugin.unboundNote": "This window has no default for {count} shortcuts: DSH does not admit their desktop combinations on the web, so the plugin declares them for the desktop app only. Choose Change to assign one here.",
      "section.core.title": "Application shortcuts",
      "section.core.description": "Shortcuts from other plugins and from DSH itself, including read-only fixed actions. Read-only here; each stays owned by its own settings.",
      "section.core.expand": "Show all {count}",
      "section.core.collapse": "Hide",
      "section.input.title": "Input behaviour",
      "section.input.description": "Choose how the composer responds to Enter, and whether Ctrl+/ opens this page.",
      "section.empty": "Nothing to show here.",
      // Binding rows.
      "row.unbound": "No shortcut",
      "row.recording": "Recording\u2026",
      "row.recordHint": "Recording \u2014 press a combination, or Escape to cancel",
      "row.remove": "Clear",
      "row.restore": "Restore default",
      "row.change": "Change",
      "row.cancel": "Cancel",
      "row.saved": "Saved",
      "row.conflict": "Conflicts with {ids}",
      "row.reserved": "Reserved by the system",
      "row.unsupported": "Not available here",
      "row.unsupportedKey": "That key cannot be assigned",
      "row.needsModifier": "A shortcut needs at least one modifier key",
      "row.tooManyKeys": "A shortcut can use at most two non-modifier keys",
      "row.edit": "Change binding for {label}",
      "row.removeLabel": "Clear the binding for {label}",
      "row.restoreLabel": "Restore the default binding for {label}",
      "section.fixed.title": "Input navigation",
      "section.fixed.description": "Handled directly by this plugin. They always work and cannot be changed.",
      // Input optimisation.
      "input.optimize.label": "Use the optimised composer keys",
      "input.optimize.description": "Sends with Ctrl+Enter, inserts a line break with Enter, and uses the complementary Queue or Steer action with Shift+Enter.",
      "input.takeover.label": "Use Ctrl+/ to open this page",
      "input.takeover.description": "Takes Ctrl+/ from the built-in shortcut reference. While that reference is open, Ctrl+/ closes it instead. Turn it off to restore the original binding.",
      // Save feedback.
      "status.failed": "The application did not accept the change.",
      "status.stale": "Another change was saved first, so this one was not applied. Try again.",
      "status.writeFailed": "The shortcut file could not be written. Check that it is not read-only.",
      "status.notReady": "The shortcut service is still loading. Try again in a moment.",
      "status.unreadable": "Key bindings could not be read, so editing is disabled. Repair the stored file and reopen the application.",
      // Shortcut command labels.
      "command.openSettings": "Open keyboard shortcut settings",
      "command.cyclePermission": "Cycle permission mode",
      "command.effortUp": "Increase reasoning effort",
      "command.effortDown": "Decrease reasoning effort",
      "command.previousInput": "Go to previous input",
      "command.nextInput": "Go to next input",
      "command.statusPage": "Open the DeepSeek status page",
      "command.toggleTodos": "Expand or collapse the task list",
      // Runtime feedback.
      "toast.permission": "Permission mode: {name}",
      "toast.permissionRisky": "Not switched to {name}: confirm the risk in the permission picker or with /permission.",
      "toast.permissionUnavailable": "Permission modes are unavailable in this session.",
      "toast.noSession": "No session is open.",
      "toast.effortUp": "Reasoning effort: {name}",
      "toast.effortDown": "Reasoning effort: {name}",
      "toast.effortAtTop": "Already at the highest reasoning effort.",
      "toast.effortAtBottom": "Already at the lowest reasoning effort.",
      "toast.effortUnavailable": "This model has no reasoning effort levels.",
      "toast.navUnavailable": "No turn navigator is available for this session.",
      "toast.navAtEdge": "No {direction} input to move to.",
      "toast.previous": "previous",
      "toast.next": "next",
      "toast.sidebarUnavailable": "The sidebar is unavailable in this window.",
      "toast.todoUnavailable": "This session has no task list."
    };
    var zh = {
      "nav.title": "\u5FEB\u6377\u952E",
      "page.title": "\u5FEB\u6377\u952E",
      "page.description": "\u7BA1\u7406\u672C\u63D2\u4EF6\u63D0\u4F9B\u7684\u5FEB\u6377\u952E\u4E0E\u8F93\u5165\u884C\u4E3A\u3002",
      "page.modified": "\u5DF2\u81EA\u5B9A\u4E49 {count} \u9879",
      "search.placeholder": "\u641C\u7D22\u547D\u4EE4\u6216\u6309\u952E",
      "search.label": "\u641C\u7D22\u5FEB\u6377\u952E",
      "search.clear": "\u6E05\u9664\u641C\u7D22",
      "search.results": "\u627E\u5230 {count} \u4E2A\u5FEB\u6377\u952E",
      "search.empty": "\u6CA1\u6709\u5339\u914D\u7684\u5FEB\u6377\u952E\u3002",
      "section.plugin.title": "\u63D2\u4EF6\u5FEB\u6377\u952E",
      "section.plugin.description": "\u672C\u63D2\u4EF6\u63D0\u4F9B\u7684\u5FEB\u6377\u952E\u3002\u70B9\u51FB\u67D0\u4E00\u884C\u6216\u300C\u4FEE\u6539\u300D\uFF0C\u518D\u6309\u4E0B\u65B0\u7684\u7EC4\u5408\u952E\u3002",
      "section.plugin.unboundNote": "\u5F53\u524D\u7A97\u53E3\u6709 {count} \u4E2A\u5FEB\u6377\u952E\u6CA1\u6709\u9ED8\u8BA4\u503C\uFF1ADSH \u7684\u6D4F\u89C8\u5668\u89C4\u5219\u4E0D\u63A5\u53D7\u8FD9\u4E9B\u684C\u9762\u7EC4\u5408\uFF0C\u6240\u4EE5\u63D2\u4EF6\u53EA\u5728\u684C\u9762\u5E94\u7528\u91CC\u58F0\u660E\u4E86\u5B83\u4EEC\u3002\u9009\u62E9\u300C\u4FEE\u6539\u300D\u53EF\u4E3A\u5F53\u524D\u7A97\u53E3\u6307\u5B9A\u7EC4\u5408\u952E\u3002",
      "section.core.title": "\u5E94\u7528\u5FEB\u6377\u952E",
      "section.core.description": "\u6765\u81EA\u5176\u4ED6\u63D2\u4EF6\u4E0E DSH \u672C\u8EAB\u7684\u5FEB\u6377\u952E\uFF0C\u5305\u62EC\u53EA\u8BFB\u7684\u56FA\u5B9A\u52A8\u4F5C\u3002\u6B64\u5904\u53EA\u8BFB\uFF0C\u4ECD\u7531\u5404\u81EA\u7684\u8BBE\u7F6E\u9875\u7BA1\u7406\u3002",
      "section.core.expand": "\u5C55\u5F00\u5168\u90E8 {count} \u4E2A",
      "section.core.collapse": "\u6536\u8D77",
      "section.input.title": "\u8F93\u5165\u884C\u4E3A",
      "section.input.description": "\u9009\u62E9\u8F93\u5165\u6846\u7684 Enter \u884C\u4E3A\uFF0C\u4EE5\u53CA Ctrl+/ \u662F\u5426\u6253\u5F00\u672C\u9875\u3002",
      "section.empty": "\u6682\u65E0\u5185\u5BB9\u3002",
      "row.unbound": "\u672A\u8BBE\u7F6E",
      "row.recording": "\u5F55\u5236\u4E2D\u2026",
      "row.recordHint": "\u5F55\u5236\u4E2D \u2014\u2014 \u8BF7\u6309\u4E0B\u65B0\u7684\u7EC4\u5408\u952E\uFF0C\u6216\u6309 Esc \u53D6\u6D88",
      "row.remove": "\u6E05\u9664",
      "row.restore": "\u6062\u590D\u9ED8\u8BA4",
      "row.change": "\u4FEE\u6539",
      "row.cancel": "\u53D6\u6D88",
      "row.saved": "\u5DF2\u4FDD\u5B58",
      "row.conflict": "\u4E0E {ids} \u51B2\u7A81",
      "row.reserved": "\u7CFB\u7EDF\u4FDD\u7559",
      "row.unsupported": "\u5F53\u524D\u73AF\u5883\u4E0D\u53EF\u7528",
      "row.unsupportedKey": "\u8BE5\u6309\u952E\u65E0\u6CD5\u88AB\u6307\u5B9A",
      "row.needsModifier": "\u5FEB\u6377\u952E\u81F3\u5C11\u9700\u8981\u4E00\u4E2A\u4FEE\u9970\u952E",
      "row.tooManyKeys": "\u5FEB\u6377\u952E\u6700\u591A\u53EA\u80FD\u4F7F\u7528\u4E24\u4E2A\u975E\u4FEE\u9970\u952E",
      "row.edit": "\u4FEE\u6539\u300C{label}\u300D\u7684\u6309\u952E",
      "row.removeLabel": "\u6E05\u9664\u300C{label}\u300D\u7684\u6309\u952E",
      "row.restoreLabel": "\u6062\u590D\u300C{label}\u300D\u7684\u9ED8\u8BA4\u6309\u952E",
      "section.fixed.title": "\u8F93\u5165\u8DF3\u8F6C",
      "section.fixed.description": "\u7531\u672C\u63D2\u4EF6\u76F4\u63A5\u5904\u7406\uFF0C\u59CB\u7EC8\u751F\u6548\uFF0C\u4E0D\u80FD\u6539\u952E\u3002",
      "input.optimize.label": "\u542F\u7528\u8F93\u5165\u4F18\u5316",
      "input.optimize.description": "Ctrl+Enter \u53D1\u9001\u6D88\u606F\uFF0CEnter \u6362\u884C\uFF0CShift+Enter \u4F7F\u7528\u4E92\u8865\u7684 Queue\uFF0FSteer \u65B9\u5F0F\u3002",
      "input.takeover.label": "\u7528 Ctrl+/ \u6253\u5F00\u672C\u9875",
      "input.takeover.description": "\u63A5\u7BA1\u539F\u672C\u5C5E\u4E8E DSH \u5FEB\u6377\u952E\u901F\u67E5\u7684 Ctrl+/\u3002\u901F\u67E5\u9762\u677F\u6253\u5F00\u65F6\uFF0CCtrl+/ \u4F1A\u5173\u95ED\u8BE5\u9762\u677F\u3002\u5173\u95ED\u540E\u6062\u590D\u539F\u7ED1\u5B9A\u3002",
      "status.failed": "\u5E94\u7528\u6CA1\u6709\u63A5\u53D7\u8FD9\u6B21\u4FEE\u6539\u3002",
      "status.stale": "\u53E6\u4E00\u5904\u4FEE\u6539\u5148\u4FDD\u5B58\u4E86\uFF0C\u8FD9\u6B21\u6CA1\u6709\u751F\u6548\uFF0C\u8BF7\u91CD\u8BD5\u3002",
      "status.writeFailed": "\u65E0\u6CD5\u5199\u5165\u5FEB\u6377\u952E\u6587\u4EF6\uFF0C\u8BF7\u786E\u8BA4\u5B83\u4E0D\u662F\u53EA\u8BFB\u7684\u3002",
      "status.notReady": "\u5FEB\u6377\u952E\u670D\u52A1\u8FD8\u5728\u52A0\u8F7D\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\u3002",
      "status.unreadable": "\u65E0\u6CD5\u8BFB\u53D6\u6309\u952E\u914D\u7F6E\uFF0C\u7F16\u8F91\u5DF2\u7981\u7528\u3002\u8BF7\u4FEE\u590D\u914D\u7F6E\u6587\u4EF6\u540E\u91CD\u65B0\u6253\u5F00\u5E94\u7528\u3002",
      "command.openSettings": "\u6253\u5F00\u5FEB\u6377\u952E\u8BBE\u7F6E",
      "command.cyclePermission": "\u5207\u6362\u6743\u9650\u6A21\u5F0F",
      "command.effortUp": "\u63D0\u9AD8\u601D\u8003\u5F3A\u5EA6",
      "command.effortDown": "\u964D\u4F4E\u601D\u8003\u5F3A\u5EA6",
      "command.previousInput": "\u8DF3\u5230\u4E0A\u4E00\u6761\u8F93\u5165",
      "command.nextInput": "\u8DF3\u5230\u4E0B\u4E00\u6761\u8F93\u5165",
      "command.statusPage": "\u6253\u5F00 DeepSeek \u670D\u52A1\u72B6\u6001\u9875",
      "command.toggleTodos": "\u5C55\u5F00\u6216\u6536\u8D77\u4EFB\u52A1\u6E05\u5355",
      "toast.permission": "\u6743\u9650\u6A21\u5F0F\uFF1A{name}",
      "toast.permissionRisky": "\u672A\u5207\u6362\u5230\u300C{name}\u300D\uFF1A\u8BF7\u5728\u6743\u9650\u9009\u62E9\u5668\u4E2D\u786E\u8BA4\u98CE\u9669\uFF0C\u6216\u4F7F\u7528 /permission \u547D\u4EE4\u542F\u7528\u3002",
      "toast.permissionUnavailable": "\u5F53\u524D\u4F1A\u8BDD\u65E0\u6CD5\u4F7F\u7528\u6743\u9650\u6A21\u5F0F\u3002",
      "toast.noSession": "\u5F53\u524D\u6CA1\u6709\u6253\u5F00\u7684\u4F1A\u8BDD\u3002",
      "toast.effortUp": "\u601D\u8003\u5F3A\u5EA6\uFF1A{name}",
      "toast.effortDown": "\u601D\u8003\u5F3A\u5EA6\uFF1A{name}",
      "toast.effortAtTop": "\u5DF2\u7ECF\u662F\u6700\u9AD8\u601D\u8003\u5F3A\u5EA6\u3002",
      "toast.effortAtBottom": "\u5DF2\u7ECF\u662F\u6700\u4F4E\u601D\u8003\u5F3A\u5EA6\u3002",
      "toast.effortUnavailable": "\u5F53\u524D\u6A21\u578B\u6CA1\u6709\u601D\u8003\u5F3A\u5EA6\u7B49\u7EA7\u3002",
      "toast.navUnavailable": "\u5F53\u524D\u4F1A\u8BDD\u6CA1\u6709\u53EF\u7528\u7684\u8F6E\u6B21\u5BFC\u822A\u3002",
      "toast.navAtEdge": "\u6CA1\u6709{direction}\u4E00\u6761\u8F93\u5165\u4E86\u3002",
      "toast.previous": "\u4E0A",
      "toast.next": "\u4E0B",
      "toast.sidebarUnavailable": "\u5F53\u524D\u7A97\u53E3\u6CA1\u6709\u53EF\u7528\u7684\u4FA7\u8FB9\u680F\u3002",
      "toast.todoUnavailable": "\u5F53\u524D\u4F1A\u8BDD\u6CA1\u6709\u4EFB\u52A1\u6E05\u5355\u3002"
    };

    // src/client/icons.js
    var import_react = require("react");
    var ICON_MEDIUM_STROKE = 1.3;
    var UPPER_KEYS = ["M4.15 6.65h.01", "M6.95 6.65h.01", "M9.75 6.65h.01", "M11.85 6.65h.01"];
    var LOWER_KEYS = ["M4.15 8.35h.01", "M6.95 8.35h.01", "M9.75 8.35h.01"];
    function KeyboardIcon(props) {
      const size = typeof props?.size === "number" ? props.size : 16;
      return (0, import_react.createElement)(
        "svg",
        {
          width: size,
          height: size,
          viewBox: "0 0 16 16",
          fill: "none",
          strokeWidth: ICON_MEDIUM_STROKE,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": true,
          focusable: false
        },
        // Body: 13 x 7 rounded rectangle, 1px inset from the 16px box.
        (0, import_react.createElement)("rect", { x: 1.65, y: 4.5, width: 12.7, height: 7, rx: 1.5, stroke: "currentColor" }),
        ...UPPER_KEYS.map((d, index) => (0, import_react.createElement)("path", { key: `upper-${index}`, d, stroke: "currentColor" })),
        ...LOWER_KEYS.map((d, index) => (0, import_react.createElement)("path", { key: `lower-${index}`, d, stroke: "currentColor" })),
        // Space bar: the widest key, centred.
        (0, import_react.createElement)("path", { d: "M4.65 10.05h6.7", stroke: "currentColor" })
      );
    }

    // src/client/prefs.js
    var STORAGE_KEY = "dsh.keyboard-shortcut.v1";
    var DEFAULTS = Object.freeze({
      /** Rotate the composer's Enter gestures. See `composer-keys.js`. */
      optimizeComposerKeys: false,
      /** Give Ctrl+/ to this plugin's Settings page. See `open-settings.js`. */
      takeOverShortcutKey: true
    });
    function readPrefs(storage) {
      if (storage === void 0) return { ...DEFAULTS };
      let raw;
      try {
        raw = storage.getItem(STORAGE_KEY);
      } catch {
        return { ...DEFAULTS };
      }
      if (raw === null) return { ...DEFAULTS };
      try {
        const parsed = JSON.parse(raw);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return { ...DEFAULTS };
        const resolved = { ...DEFAULTS };
        for (const key of Object.keys(DEFAULTS)) {
          if (typeof parsed[key] === "boolean") resolved[key] = parsed[key];
        }
        return resolved;
      } catch {
        return { ...DEFAULTS };
      }
    }
    function createPrefs(storage) {
      let value = readPrefs(storage);
      const listeners = /* @__PURE__ */ new Set();
      const publish = (next) => {
        value = next;
        for (const listener of [...listeners]) {
          try {
            listener();
          } catch (error) {
            console.error("[dsh-keyboard-shortcut] preference listener failed", error);
          }
        }
      };
      return {
        getSnapshot: () => value,
        subscribe: (listener) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        set: (key, next) => {
          if (!(key in DEFAULTS)) throw new Error(`unknown preference: ${key}`);
          if (value[key] === next) return;
          const updated = { ...value, [key]: next };
          publish(updated);
          if (storage === void 0) return;
          try {
            storage.setItem(STORAGE_KEY, JSON.stringify(updated));
          } catch (error) {
            console.warn("[dsh-keyboard-shortcut] preference was not persisted", error);
          }
        },
        adopt: (event) => {
          if (event.key !== STORAGE_KEY) return;
          publish(readPrefs(storage));
        }
      };
    }

    // src/client/notices.js
    var import_react2 = require("react");

    // src/client/styles.js
    var installed = /* @__PURE__ */ new Map();
    function release(id) {
      const record = installed.get(id);
      if (record === void 0) return;
      record.refs -= 1;
      if (record.refs > 0) return;
      installed.delete(id);
      try {
        record.element.remove();
      } catch {
      }
    }
    function retainStylesheet(doc, id, text, path) {
      if (doc?.head === void 0 || doc?.head === null) return () => {
      };
      const existing = installed.get(id);
      if (existing !== void 0 && existing.doc === doc && existing.element.isConnected) {
        existing.refs += 1;
      } else {
        const element = doc.createElement("style");
        element.dataset.plugin = "dsh-keyboard-shortcut";
        element.dataset.path = path;
        element.textContent = text;
        doc.head.appendChild(element);
        installed.set(id, { doc, element, refs: 1 });
      }
      let released = false;
      return () => {
        if (released) return;
        released = true;
        release(id);
      };
    }

    // src/client/notices.js
    var STYLE_TAG = "dsh-keyboard-shortcut/notices.css";
    var STYLE_PATH = "src/client/notices.js";
    var CSS = {
      root: "dshKbdToastRoot",
      toast: "dshKbdToast"
    };
    var STYLESHEET = `
    .${CSS.root}{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--dsh-composer-height,152px) + 24px);z-index:1200;pointer-events:none;display:flex;justify-content:center}
    .${CSS.toast}{box-sizing:border-box;max-width:min(420px,calc(100vw - 48px));border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent);padding:8px 14px;font-size:13px;line-height:20px;animation:dshKbdToastIn .12s ease-out}
    @keyframes dshKbdToastIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
    @media (prefers-reduced-motion:reduce){.${CSS.toast}{animation:none}}
    `;
    var VISIBLE_MS = 2200;
    function createNotices() {
      let current;
      let timer;
      const listeners = /* @__PURE__ */ new Set();
      const publish = (next) => {
        current = next;
        for (const listener of [...listeners]) {
          try {
            listener();
          } catch (error) {
            console.error("[dsh-keyboard-shortcut] notice listener failed", error);
          }
        }
      };
      const clear = () => {
        if (timer !== void 0) {
          clearTimeout(timer);
          timer = void 0;
        }
        if (current !== void 0) publish(void 0);
      };
      return {
        get: () => current,
        subscribe: (listener) => {
          listeners.add(listener);
          return () => {
            listeners.delete(listener);
          };
        },
        /**
         * Show one notice.
         *
         * @param text - Message text. An empty string is ignored.
         * @returns Nothing.
         */
        show: (text) => {
          if (typeof text !== "string" || text === "") return;
          if (current?.text === text) return;
          if (timer !== void 0) clearTimeout(timer);
          publish({ text, seq: (current?.seq ?? 0) + 1 });
          timer = setTimeout(() => {
            timer = void 0;
            if (current?.text === text) publish(void 0);
          }, VISIBLE_MS);
        },
        dispose: () => {
          if (timer !== void 0) clearTimeout(timer);
          timer = void 0;
          listeners.clear();
        }
      };
    }
    function createNoticeOverlay(notices) {
      return function KeyboardShortcutNotices() {
        const notice = (0, import_react2.useSyncExternalStore)(notices.subscribe, notices.get);
        (0, import_react2.useEffect)(() => {
          if (typeof document === "undefined") return void 0;
          return retainStylesheet(document, STYLE_TAG, STYLESHEET, STYLE_PATH);
        }, []);
        if (notice === void 0) return null;
        return (0, import_react2.createElement)(
          "div",
          { className: CSS.root, role: "status", "aria-live": "polite" },
          (0, import_react2.createElement)("div", { className: CSS.toast, key: notice.seq }, notice.text)
        );
      };
    }

    // src/client/composer-keys.js
    var COMPOSER_SELECTOR = "[data-composer-input]";
    var MENU_SELECTOR = "[data-trigger-menu]";
    var FLAGS = ["shiftKey", "ctrlKey", "metaKey"];
    function applyFlags(event, next) {
      for (const flag of FLAGS) {
        try {
          Object.defineProperty(event, flag, {
            value: next[flag] ?? false,
            configurable: true,
            enumerable: true,
            writable: true
          });
        } catch {
          return false;
        }
      }
      return FLAGS.every((flag) => event[flag] === (next[flag] ?? false));
    }
    function rewriteFor(event) {
      const { altKey, ctrlKey, metaKey, shiftKey } = event;
      if (altKey || ctrlKey && metaKey) return void 0;
      if (ctrlKey || metaKey) {
        return { shiftKey: false, ctrlKey: false, metaKey: false };
      }
      if (shiftKey) {
        return { shiftKey: false, ctrlKey: true, metaKey: false };
      }
      return { shiftKey: true, ctrlKey: false, metaKey: false };
    }
    function isComposerEvent(event) {
      for (const node of event.composedPath()) {
        if (!(node instanceof Element)) continue;
        if (node.closest("[inert]") !== null) return false;
        if (!node.matches(COMPOSER_SELECTOR)) continue;
        const editable = node.getAttribute("contenteditable");
        return editable === "true" || editable === "";
      }
      return false;
    }
    function isMenuOpen(doc) {
      return doc.querySelector(MENU_SELECTOR) !== null;
    }
    function installComposerKeys(doc, isEnabled) {
      const view = doc.defaultView;
      if (view === null) return () => {
      };
      const onKeyDown = (event) => {
        if (!isEnabled()) return;
        if (event.key !== "Enter" || event.code !== "Enter") return;
        if (event.isComposing || event.keyCode === 229) return;
        if (event.defaultPrevented) return;
        if (!isComposerEvent(event)) return;
        if (isMenuOpen(doc)) return;
        const next = rewriteFor(event);
        if (next === void 0) return;
        applyFlags(event, next);
      };
      view.addEventListener("keydown", onKeyDown, true);
      return () => {
        view.removeEventListener("keydown", onKeyDown, true);
      };
    }

    // src/client/permission-cycle.js
    var PERMISSION_SERVICE = "remote:permissionPresets";
    var CATALOG_CHANGED = "permission-presets/catalog-changed";
    var PERMISSION_PROJECTION = "permissions";
    var RISKY_PERMISSIONS = /* @__PURE__ */ new Set(["danger-full-access", "auto"]);
    function readPermissionMode(session) {
      if (session === void 0) return void 0;
      return session.projections.faceOf(PERMISSION_PROJECTION).getSnapshot()?.currentValue;
    }
    function isRiskyPermission(value) {
      return RISKY_PERMISSIONS.has(value);
    }
    function createPermissionCatalog(ctx) {
      let options;
      let failure;
      let epoch = 0;
      let disposed = false;
      const namespace = () => {
        try {
          return ctx.get?.(PERMISSION_SERVICE);
        } catch {
          return void 0;
        }
      };
      const load = async () => {
        const remote = namespace();
        if (typeof remote?.catalog !== "function") {
          failure = new Error("the permission catalog is not available in this deployment");
          return options;
        }
        const mine = ++epoch;
        try {
          const result = await remote.catalog();
          if (disposed || mine !== epoch) return options;
          if (!result.ok) {
            failure = new Error(`${result.error.code}: ${result.error.message}`);
            return options;
          }
          failure = void 0;
          options = result.value.options.map((option) => ({ ...option }));
          return options;
        } catch (error) {
          if (!disposed && mine === epoch) failure = error;
          return options;
        }
      };
      let off;
      try {
        off = ctx.get?.("remote")?.$on?.(CATALOG_CHANGED, () => {
          void load();
        });
      } catch {
        off = void 0;
      }
      let offGeneration;
      try {
        const generation = ctx.get?.("connection")?.generation;
        if (typeof generation?.subscribe === "function") {
          offGeneration = generation.subscribe(() => {
            if (disposed) return;
            options = void 0;
            failure = void 0;
            epoch += 1;
            void load();
          });
        }
      } catch {
        offGeneration = void 0;
      }
      void load();
      return {
        load,
        get: () => options,
        failure: () => failure,
        dispose: () => {
          disposed = true;
          if (typeof off === "function") off();
          if (typeof offGeneration === "function") offGeneration();
        }
      };
    }
    async function cyclePermissionMode(ctx, catalog, session) {
      const options = catalog.get() ?? await catalog.load();
      if (options === void 0) {
        throw catalog.failure() ?? new Error("the permission catalog has no complete value");
      }
      if (options.length === 0) throw new Error("no permission modes are available");
      const current = readPermissionMode(session);
      const at = options.findIndex((option) => option.value === current);
      const next = options[(at + 1) % options.length];
      if (next === void 0) throw new Error("the permission catalog advertised no usable option");
      if (isRiskyPermission(next.value)) return { status: "risky", option: next };
      const result = await session.command(`/permission ${next.value}`);
      if (!result.ok) {
        throw new Error(`permission switch failed: ${result.error.code}: ${result.error.message}`);
      }
      if (!result.value.matched) throw new Error("the Host offers no /permission command");
      return { status: "applied", option: next };
    }
    function permissionLabel(catalog, value) {
      return catalog.get()?.find((option) => option.value === value)?.name ?? value;
    }

    // src/client/effort-step.js
    var MODEL_SELECTION = "modelSelection";
    function readSelection(ctx, sessionId) {
      const binding = ctx.get("sessions")?.binding?.(sessionId);
      if (binding === void 0) return void 0;
      const projection = binding.session.projections.faceOf(MODEL_SELECTION).getSnapshot();
      return projection?.next ?? projection?.lastUsed ?? void 0;
    }
    function reasoningFor(groups, selection) {
      const model = groups.find((group) => group.id === selection.provider)?.models.find((candidate) => candidate.id === selection.model);
      const reasoning = model?.reasoning;
      if (reasoning === void 0 || reasoning.efforts.length === 0) return void 0;
      return reasoning;
    }
    async function stepEffort(ctx, sessionId, delta) {
      const selection = readSelection(ctx, sessionId);
      if (selection === void 0) throw new Error("this session has no model selection yet");
      const directories = ctx.get("modelDirectories");
      if (directories === void 0) throw new Error("the model directory is not available in this deployment");
      const directory = directories.directoryFor(sessionId);
      await directory.load();
      const state = directory.store.getSnapshot();
      const reasoning = reasoningFor(state.groups ?? [], selection);
      if (reasoning === void 0) throw new Error("this model advertises no reasoning effort levels");
      const levels = reasoning.efforts;
      const effective = selection.reasoningEffort ?? reasoning.defaultEffort;
      const index = levels.findIndex((level) => level.id === effective);
      if (index === -1) {
        if (delta < 0) {
          const error = new Error("already at the lowest reasoning effort");
          error.code = "effort-at-bottom";
          throw error;
        }
      }
      const from = index === -1 ? -1 : index;
      const to = Math.min(Math.max(from + delta, 0), levels.length - 1);
      if (to === index) {
        const limit = delta > 0 ? "top" : "bottom";
        const error = new Error(`already at the ${limit} reasoning effort`);
        error.code = limit === "top" ? "effort-at-top" : "effort-at-bottom";
        throw error;
      }
      const target = levels[to];
      if (target === void 0) throw new Error("this model advertises no reasoning effort levels");
      const result = await directory.select({
        provider: selection.provider,
        model: selection.model,
        reasoningEffort: target.id
      });
      if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
      return target.name;
    }

    // src/client/prompt-nav.js
    var SCROLLER_SELECTOR = '[class*="scroller"]';
    var TURN_ROW_SELECTOR = "[data-chat-turn]";
    var CONVERSATION_REGION = "[data-conversation-region]";
    var MARK_PITCH_PX = 10;
    var RAIL_INSET_PX = 6;
    var MOUNT_FRAME_BUDGET = 30;
    function nextFrame(doc) {
      return new Promise((resolve) => {
        const view = doc.defaultView;
        if (view === null || typeof view.requestAnimationFrame !== "function") {
          setTimeout(resolve, 16);
          return;
        }
        view.requestAnimationFrame(() => {
          resolve();
        });
      });
    }
    function findRail(doc) {
      const rails = [...doc.querySelectorAll("nav")].filter(
        (nav) => nav.querySelector("button[data-index]") !== null
      );
      if (rails.length === 0) return void 0;
      const region = doc.querySelector(CONVERSATION_REGION);
      const rail = (region === null ? void 0 : rails.find((nav) => region.contains(nav))) ?? rails[0];
      if (rail === void 0) return void 0;
      const marks = [...rail.querySelectorAll("button[data-index]")].map((element) => ({ element, index: Number(element.dataset.index) })).filter((mark) => Number.isInteger(mark.index)).sort((left, right) => left.index - right.index);
      return marks.length === 0 ? void 0 : { rail, marks };
    }
    function activeIndex(marks) {
      return marks.find((mark) => mark.element.getAttribute("aria-current") === "true")?.index;
    }
    function scrollRailTo(rail, index) {
      const scroller = rail.querySelector(SCROLLER_SELECTOR) ?? rail;
      const centred = RAIL_INSET_PX + index * MARK_PITCH_PX - scroller.clientHeight / 2;
      const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      scroller.scrollTop = Math.min(Math.max(centred, 0), max);
    }
    function scrollTranscript(doc, delta, currentTurn) {
      const rows = [...doc.querySelectorAll(TURN_ROW_SELECTOR)].map((element) => ({ element, turn: Number(element.dataset.chatTurn) })).filter((row) => Number.isInteger(row.turn)).sort((left, right) => left.turn - right.turn);
      if (rows.length === 0) return false;
      const target = currentTurn === void 0 ? delta < 0 ? rows[rows.length - 1] : rows[0] : delta < 0 ? [...rows].reverse().find((row) => row.turn < currentTurn) : rows.find((row) => row.turn > currentTurn);
      if (target === void 0) return false;
      target.element.scrollIntoView({ block: "start", behavior: "smooth" });
      return true;
    }
    async function navigateInput(doc, delta) {
      const rail = findRail(doc);
      if (rail === void 0) {
        return scrollTranscript(doc, delta) ? "moved" : "unavailable";
      }
      const current = activeIndex(rail.marks);
      const first = rail.marks[0]?.index;
      const last = rail.marks[rail.marks.length - 1]?.index;
      if (current === void 0) {
        if (first === void 0 || last === void 0) return "unavailable";
        return clickMark(rail, delta < 0 ? first : last, doc) ? "moved" : "unavailable";
      }
      const target = current + delta;
      if (target < 0) return "edge";
      if (await clickMarkAsync(rail, target, doc)) return "moved";
      const moved = scrollTranscript(doc, delta, current);
      return moved ? "moved" : target === 0 ? "edge" : "unavailable";
    }
    function clickMark(rail, index, doc) {
      const mark = rail.marks.find((candidate) => candidate.index === index);
      if (mark === void 0) return false;
      mark.element.click();
      return true;
    }
    async function clickMarkAsync(rail, index, doc) {
      if (clickMark(rail, index, doc)) return true;
      scrollRailTo(rail.rail, index);
      for (let frame = 0; frame < MOUNT_FRAME_BUDGET; frame += 1) {
        await nextFrame(doc);
        const refreshed = findRail(doc);
        if (refreshed !== void 0 && clickMark(refreshed, index, doc)) return true;
      }
      return false;
    }

    // src/client/status-page.js
    var STATUS_URL = "https://status.deepseek.com/";
    var STATUS_HOST = "status.deepseek.com";
    var BROWSER_KIND = "browser";
    var BROWSER_STORE_PREFIX = "dsh.sidebar-browser.v1.";
    var lastOpened = /* @__PURE__ */ new Map();
    function safeStorage() {
      try {
        return typeof localStorage === "undefined" ? void 0 : localStorage;
      } catch {
        return void 0;
      }
    }
    function isStatusAddress(url) {
      if (typeof url !== "string" || url === "") return false;
      try {
        const parsed = new URL(url);
        return parsed.hostname.toLowerCase() === STATUS_HOST;
      } catch {
        return false;
      }
    }
    function browserTabAddress(storage, sessionId, tabId) {
      if (storage === void 0 || typeof sessionId !== "string") return void 0;
      let raw;
      try {
        raw = storage.getItem(`${BROWSER_STORE_PREFIX}${sessionId}`);
      } catch {
        return void 0;
      }
      if (raw === null || raw === void 0) return void 0;
      let state;
      try {
        state = JSON.parse(raw);
      } catch {
        return void 0;
      }
      const saved = state?.byTab?.[tabId];
      if (saved === void 0 || saved === null) return void 0;
      const index = saved.index;
      if (typeof index !== "number" || index < 0) return void 0;
      const entry = Array.isArray(saved.entries) ? saved.entries[index] : void 0;
      return typeof entry?.url === "string" ? entry.url : void 0;
    }
    function openStatusPage(sidebar, options = {}) {
      if (sidebar === void 0) return "no-sidebar";
      const mounted = sidebar.mounted?.getSnapshot?.();
      if (typeof mounted !== "string" || mounted === "") return "no-session";
      const sessionId = mounted;
      const storage = "storage" in options ? options.storage : safeStorage();
      const tabs = sidebar.openTabs?.getSnapshot?.() ?? [];
      const mine = tabs.filter((tab) => tab.kind === BROWSER_KIND && tab.sessionId === sessionId);
      const addressOf = (tabId) => browserTabAddress(storage, sessionId, tabId);
      const remembered = lastOpened.get(sessionId);
      const showing = mine.find((tab) => isStatusAddress(addressOf(tab.tabId))) ?? mine.find((tab) => addressOf(tab.tabId) === void 0 && tab.tabId === remembered);
      if (showing !== void 0) {
        if (sidebar.isExpanded?.() !== true) sidebar.toggleExpanded?.();
        sidebar.focus?.(showing.tabId);
        lastOpened.set(sessionId, showing.tabId);
        return "focused";
      }
      const before = new Set(mine.map((tab) => tab.tabId));
      sidebar.openTab(BROWSER_KIND, { params: { url: STATUS_URL } });
      const opened = (sidebar.openTabs?.getSnapshot?.() ?? []).filter(
        (tab) => tab.kind === BROWSER_KIND && tab.sessionId === sessionId && !before.has(tab.tabId)
      );
      if (opened.length > 0) lastOpened.set(sessionId, opened[opened.length - 1].tabId);
      return "opened";
    }

    // src/client/todo-toggle.js
    var PANEL_SELECTOR = '[data-testid="todo-panel"]';
    var COMPOSER_REGION = '[data-conversation-region="composer"]';
    function findPanel(doc) {
      const panels = [...doc.querySelectorAll(PANEL_SELECTOR)];
      if (panels.length === 0) return void 0;
      const region = doc.querySelector(COMPOSER_REGION);
      if (region === null) return panels[0];
      return panels.find((panel) => region.contains(panel)) ?? panels[0];
    }
    function toggleTodoList(doc) {
      if (doc === void 0) return "unavailable";
      const panel = findPanel(doc);
      if (panel === void 0) return "unavailable";
      const header = panel.querySelector("button");
      if (header === null) return "unavailable";
      header.click();
      return "toggled";
    }

    // src/client/settings-page.js
    var import_react3 = require("react");

    // src/client/slots.js
    function labelText(label) {
      try {
        const value = typeof label === "function" ? label() : label;
        return typeof value === "string" ? value : "";
      } catch {
        return "";
      }
    }

    // src/client/settings-page.js
    var STYLE_TAG2 = "dsh-keyboard-shortcut/settings-page.css";
    var STYLE_PATH2 = "src/client/settings-page.js";
    var CSS2 = {
      root: "dshKbd_root",
      header: "dshKbd_header",
      titleRow: "dshKbd_titleRow",
      title: "dshKbd_title",
      intro: "dshKbd_intro",
      modified: "dshKbd_modified",
      search: "dshKbd_search",
      searchIcon: "dshKbd_searchIcon",
      searchInput: "dshKbd_searchInput",
      searchClear: "dshKbd_searchClear",
      searchSummary: "dshKbd_searchSummary",
      section: "dshKbd_section",
      sectionHead: "dshKbd_sectionHead",
      sectionTitle: "dshKbd_sectionTitle",
      count: "dshKbd_count",
      sectionText: "dshKbd_sectionText",
      note: "dshKbd_note",
      disclosure: "dshKbd_disclosure",
      disclosureOpen: "dshKbd_disclosureOpen",
      card: "dshKbd_card",
      row: "dshKbd_row",
      rowRecording: "dshKbd_rowRecording",
      rowButton: "dshKbd_rowButton",
      rowText: "dshKbd_rowText",
      rowTitle: "dshKbd_rowTitle",
      rowHint: "dshKbd_rowHint",
      rowHintError: "dshKbd_rowHintError",
      rowHintOk: "dshKbd_rowHintOk",
      control: "dshKbd_control",
      keys: "dshKbd_keys",
      key: "dshKbd_key",
      separator: "dshKbd_separator",
      button: "dshKbd_button",
      buttonQuiet: "dshKbd_buttonQuiet",
      recording: "dshKbd_recording",
      empty: "dshKbd_empty",
      switchRow: "dshKbd_switchRow",
      switchTrack: "dshKbd_switchTrack",
      switchKnob: "dshKbd_switchKnob",
      switchOn: "dshKbd_switchOn"
    };
    var STYLESHEET2 = `
    .${CSS2.root}{display:flex;flex-direction:column;gap:24px;min-width:0;padding:0 0 8px;color:var(--dsw-alias-label-primary)}
    .${CSS2.header}{display:flex;flex-direction:column;gap:4px;min-width:0}
    .${CSS2.titleRow}{display:flex;align-items:baseline;justify-content:space-between;gap:12px;min-width:0}
    .${CSS2.title}{margin:0;font-size:18px;line-height:28px;font-weight:500}
    .${CSS2.intro}{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
    .${CSS2.modified}{flex:none;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;white-space:nowrap}
    .${CSS2.search}{box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;height:36px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-module-platform)}
    .${CSS2.search}:focus-within{border-color:var(--dsw-alias-state-business-primary);box-shadow:0 0 0 1px var(--dsw-alias-state-business-primary)}
    .${CSS2.searchIcon}{flex:none;color:var(--dsw-alias-label-tertiary)}
    .${CSS2.searchInput}{flex:1;min-width:0;padding:0;border:0;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px}
    .${CSS2.searchInput}::placeholder{color:var(--dsw-alias-label-tertiary);opacity:1}
    .${CSS2.searchInput}::-webkit-search-cancel-button{-webkit-appearance:none;display:none}
    .${CSS2.searchClear}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex:none;width:18px;height:18px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}
    .${CSS2.searchClear}:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
    .${CSS2.searchSummary}{margin:-12px 0 0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
    .${CSS2.section}{display:flex;flex-direction:column;gap:8px;min-width:0}
    .${CSS2.sectionHead}{display:flex;align-items:center;gap:8px;min-width:0}
    .${CSS2.sectionTitle}{margin:0;color:var(--dsw-alias-label-primary);font-size:13px;line-height:22px;font-weight:500}
    .${CSS2.count}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:18px;font-variant-numeric:tabular-nums}
    .${CSS2.sectionText}{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
    .${CSS2.note}{margin:0;padding:6px 10px;border-radius:8px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);font-size:12px;line-height:18px}
    .${CSS2.disclosure}{display:inline-flex;align-items:center;gap:4px;margin-left:auto;padding:2px 4px;border:0;border-radius:4px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap}
    .${CSS2.disclosure}:hover{color:var(--dsw-alias-label-primary)}
    .${CSS2.disclosure} svg{transition:transform .12s ease}
    .${CSS2.disclosureOpen} svg{transform:rotate(180deg)}
    .${CSS2.card}{box-sizing:border-box;min-width:0;padding:0 16px;border:.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l2));border-radius:var(--dsw-radius-xl);background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-module-platform))}
    .${CSS2.card}[hidden]{display:none}
    .${CSS2.row}{position:relative;box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:56px;padding:12px 0}
    .${CSS2.row} + .${CSS2.row}{border-top:.5px solid var(--dsw-alias-border-l2)}
    .${CSS2.rowRecording}{border-radius:var(--dsw-radius-md)}
    .${CSS2.rowButton}{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;border-radius:var(--dsw-radius-md);background:transparent;cursor:pointer}
    .${CSS2.rowButton}:disabled{cursor:default}
    @media (hover:hover){.${CSS2.row}:has(.${CSS2.rowButton}:not(:disabled):hover){background:var(--dsw-alias-interactive-bg-hover)}}
    .${CSS2.rowButton}:focus-visible{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:-1px}
    .${CSS2.rowText}{position:relative;z-index:1;display:flex;flex-direction:column;gap:2px;flex:1;min-width:0;pointer-events:none}
    .${CSS2.rowTitle}{color:var(--dsw-alias-label-primary);font-size:14px;line-height:22px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .${CSS2.rowHint}{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
    .${CSS2.rowHintError}{color:var(--dsw-alias-state-error-primary)}
    .${CSS2.rowHintOk}{color:var(--dsw-alias-state-success-secondary)}
    .${CSS2.control}{position:relative;z-index:2;display:flex;align-items:center;gap:4px;flex:none;pointer-events:none}
    .${CSS2.control} button{pointer-events:auto}
    .${CSS2.keys}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;height:26px;border-radius:10px;background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-secondary);padding:0 10px;font-size:12px;line-height:18px;font-variant-numeric:tabular-nums;white-space:nowrap}
    .${CSS2.key}{font-family:inherit}
    .${CSS2.separator}{font:inherit;color:var(--dsw-alias-label-tertiary)}
    .${CSS2.button}{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-module-platform);color:var(--dsw-alias-label-primary);border:none;cursor:pointer;font:inherit;font-size:12px;line-height:18px;height:28px;padding:0 10px;white-space:nowrap}
    .${CSS2.button}:hover{background:var(--dsw-alias-interactive-bg-hover)}
    .${CSS2.button}:disabled{cursor:default;opacity:.45}
    .${CSS2.buttonQuiet}{background:transparent;color:var(--dsw-alias-label-tertiary);padding:0 8px}
    .${CSS2.buttonQuiet}:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
    .${CSS2.recording}{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary))}
    .${CSS2.empty}{margin:0;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px;padding:12px 0}
    .${CSS2.switchRow}{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 0}
    .${CSS2.switchRow} + .${CSS2.switchRow}{border-top:.5px solid var(--dsw-alias-border-l2)}
    /* Match the shipped Switch primitive: the checked thumb uses the foreground-on-brand
       token, not white. In dark mode brand-primary is near-white, so a white thumb on
       the white track left no visible knob and the control stopped reading as a switch. */
    .${CSS2.switchTrack}{box-sizing:border-box;flex:none;width:36px;height:20px;border-radius:999px;background:var(--dsw-alias-border-l3,var(--dsw-alias-border-l2));border:none;cursor:pointer;padding:2px;position:relative;corner-shape:round;transition:background-color .12s}
    .${CSS2.switchOn}{background:var(--dsw-alias-brand-primary)}
    .${CSS2.switchKnob}{display:block;position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;corner-shape:round;background:var(--dsw-alias-switch-thumb,var(--dsw-alias-label-tertiary));transition:transform .12s,background-color .12s}
    .${CSS2.switchOn} .${CSS2.switchKnob}{transform:translateX(16px);background:var(--dsw-alias-label-primary-foreground)}
    .${CSS2.button}:focus-visible,.${CSS2.buttonQuiet}:focus-visible,.${CSS2.switchTrack}:focus-visible,.${CSS2.searchClear}:focus-visible,.${CSS2.disclosure}:focus-visible{outline:1px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
    @media (max-width:560px){
      .${CSS2.row}{flex-wrap:wrap}
      .${CSS2.rowText}{min-width:120px}
      .${CSS2.control}{margin-left:auto;flex-wrap:wrap;justify-content:flex-end}
      .${CSS2.titleRow}{flex-wrap:wrap}
    }
    `;
    function injectStyles(doc) {
      return retainStylesheet(doc, STYLE_TAG2, STYLESHEET2, STYLE_PATH2);
    }
    var MODIFIER_CODES = /* @__PURE__ */ new Set([
      "ShiftLeft",
      "ShiftRight",
      "ControlLeft",
      "ControlRight",
      "AltLeft",
      "AltRight",
      "MetaLeft",
      "MetaRight"
    ]);
    function describeFailure(outcome, t, nameOf = (id) => id) {
      const status = outcome?.status;
      if (status === "conflict" || status === "refused" && outcome.issue === "conflict") {
        const ids = Array.isArray(outcome.conflicts) ? outcome.conflicts : [];
        return ids.length > 0 ? t("row.conflict", { ids: ids.map((id) => nameOf(id)).join(", ") }) : t("status.failed");
      }
      if (status === "unreadable") return t("status.unreadable");
      if (status === "stale") return t("status.stale");
      if (status === "write-failed") return t("status.writeFailed");
      if (status === "not-ready") return t("status.notReady");
      if (status === "not-owned") return t("status.failed");
      if (status === "refused") {
        const issue = outcome.issue;
        if (issue === "reserved") return t("row.reserved");
        if (issue === "modifier-required") return t("row.needsModifier");
        if (issue === "unsupported-key") return t("row.unsupportedKey");
        if (issue === "unsupported-browser") return t("row.unsupported");
        return t("status.failed");
      }
      return t("status.failed");
    }
    function keycaps(keys, t) {
      if (!Array.isArray(keys) || keys.length === 0) {
        return (0, import_react3.createElement)("span", { className: CSS2.keys }, t("row.unbound"));
      }
      return (0, import_react3.createElement)(
        "span",
        { className: CSS2.keys },
        keys.map(
          (key, index) => (0, import_react3.createElement)("span", { className: key === "+" ? CSS2.separator : CSS2.key, key: `${key}:${index}` }, key)
        )
      );
    }
    function matchesQuery(row, query) {
      const needle = String(query ?? "").trim().toLowerCase();
      if (needle === "") return true;
      const terms = needle.split(/\s+/u).filter((term) => term !== "");
      const haystack = [
        labelText(row?.label),
        ...Array.isArray(row?.keys) ? row.keys : [],
        ...Array.isArray(row?.aliases) ? row.aliases : [],
        typeof row?.id === "string" ? row.id : ""
      ].join(" ").toLowerCase();
      return terms.every((term) => haystack.includes(term));
    }
    function SearchField(props) {
      const { query, onChange, inputRef, t } = props;
      const clear = () => {
        onChange("");
        inputRef?.current?.focus?.();
      };
      return (0, import_react3.createElement)(
        "div",
        { className: CSS2.search, role: "search" },
        (0, import_react3.createElement)(
          "svg",
          { className: CSS2.searchIcon, width: 14, height: 14, viewBox: "0 0 14 14", fill: "none", "aria-hidden": "true" },
          (0, import_react3.createElement)("circle", { cx: 5.9, cy: 5.9, r: 4.4, stroke: "currentColor", strokeWidth: 1.3 }),
          (0, import_react3.createElement)("path", { d: "m9.2 9.2 3.1 3.1", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round" })
        ),
        (0, import_react3.createElement)("input", {
          ref: inputRef,
          className: CSS2.searchInput,
          type: "search",
          value: query,
          placeholder: t("search.placeholder"),
          "aria-label": t("search.label"),
          autoComplete: "off",
          spellCheck: false,
          onChange: (event) => onChange(event.target.value),
          onKeyDown: (event) => {
            if (event.key === "Escape" && query !== "") {
              event.preventDefault();
              event.stopPropagation();
              clear();
            }
          }
        }),
        query === "" ? null : (0, import_react3.createElement)(
          "button",
          { type: "button", className: CSS2.searchClear, "aria-label": t("search.clear"), onClick: clear },
          (0, import_react3.createElement)(
            "svg",
            { width: 10, height: 10, viewBox: "0 0 10 10", fill: "none", "aria-hidden": "true" },
            (0, import_react3.createElement)("path", {
              d: "M2 2l6 6M8 2 2 8",
              stroke: "currentColor",
              strokeWidth: 1.3,
              strokeLinecap: "round"
            })
          )
        )
      );
    }
    function PreferenceRow(props) {
      const { label, description, value, onChange, preference } = props;
      const descriptionId = (0, import_react3.useId)();
      return (0, import_react3.createElement)(
        "div",
        { className: CSS2.switchRow },
        (0, import_react3.createElement)(
          "div",
          { className: CSS2.rowText },
          (0, import_react3.createElement)("div", { className: CSS2.rowTitle }, label),
          (0, import_react3.createElement)("p", { id: descriptionId, className: CSS2.rowHint }, description)
        ),
        (0, import_react3.createElement)(
          "button",
          {
            type: "button",
            role: "switch",
            "data-preference": preference,
            "aria-checked": value,
            "aria-label": label,
            "aria-describedby": descriptionId,
            className: value === true ? `${CSS2.switchTrack} ${CSS2.switchOn}` : CSS2.switchTrack,
            onClick: () => {
              onChange(value !== true);
            }
          },
          (0, import_react3.createElement)("span", { className: CSS2.switchKnob })
        )
      );
    }
    function modifiersOf(event) {
      const modifiers = [];
      if (event.ctrlKey) modifiers.push("control");
      if (event.altKey) modifiers.push("alt");
      if (event.shiftKey) modifiers.push("shift");
      if (event.metaKey) modifiers.push("meta");
      return modifiers;
    }
    function makeRecorder(props) {
      const { onCommit, onCancel, t, desktopChords = false } = props;
      let pressed = [];
      let modifiers = [];
      let finished = false;
      const keydown = (event) => {
        if (finished) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          finished = true;
          onCancel();
          return;
        }
        if (event.key === "Tab") {
          finished = true;
          onCancel();
          return;
        }
        if (!desktopChords) {
          if (MODIFIER_CODES.has(event.code)) return;
          if (event.repeat) {
            event.preventDefault();
            event.stopPropagation();
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          const current = modifiersOf(event);
          if (current.length === 0) {
            finished = true;
            onCommit(void 0, t("row.needsModifier"));
            return;
          }
          finished = true;
          onCommit({ code: event.code, modifiers: current });
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
        if (MODIFIER_CODES.has(event.code)) return;
        if (pressed.includes(event.code)) return;
        if (pressed.length >= 2) {
          finished = true;
          onCommit(void 0, t("row.tooManyKeys"));
          return;
        }
        pressed = [...pressed, event.code];
        modifiers = modifiersOf(event);
      };
      const keyup = (event) => {
        if (!desktopChords) return;
        event.preventDefault();
        event.stopPropagation();
        if (finished) return;
        if (MODIFIER_CODES.has(event.code)) return;
        if (pressed.length === 0 || event.code !== pressed[0]) return;
        finished = true;
        const codes = [...pressed];
        onCommit({
          code: codes[0],
          ...codes[1] === void 0 ? {} : { secondCode: codes[1] },
          modifiers: [...modifiers]
        });
      };
      return { keydown, keyup };
    }
    function EditableRow(props) {
      const { row, t, recordingId, setRecordingId, save, describeBinding, nameOf, desktopChords } = props;
      const [feedback, setFeedback] = (0, import_react3.useState)(void 0);
      const [busy, setBusy] = (0, import_react3.useState)(false);
      const active = recordingId === row.id;
      const name = labelText(row.label) || row.id;
      const rowButtonRef = (0, import_react3.useRef)(null);
      const rowRef = (0, import_react3.useRef)(null);
      const wasActive = (0, import_react3.useRef)(false);
      const finish = (0, import_react3.useCallback)(
        (outcome) => {
          if (outcome?.status === "saved") setFeedback({ tone: "ok", text: t("row.saved") });
          else setFeedback({ tone: "error", text: describeFailure(outcome, t, nameOf) });
        },
        [nameOf, t]
      );
      const commit = (0, import_react3.useCallback)(
        async (binding, message) => {
          setRecordingId(void 0);
          if (message !== void 0) {
            setFeedback({ tone: "error", text: message });
            return;
          }
          setBusy(true);
          try {
            finish(await save(row.id, binding));
          } finally {
            setBusy(false);
          }
        },
        [finish, row.id, save, setRecordingId]
      );
      const cancel = (0, import_react3.useCallback)(() => {
        setRecordingId(void 0);
        setFeedback(void 0);
      }, [setRecordingId]);
      (0, import_react3.useEffect)(() => {
        if (!active) return void 0;
        const recorder = makeRecorder({ onCommit: commit, onCancel: cancel, t, desktopChords: desktopChords === true });
        window.addEventListener("keydown", recorder.keydown, true);
        if (desktopChords === true) window.addEventListener("keyup", recorder.keyup, true);
        return () => {
          window.removeEventListener("keydown", recorder.keydown, true);
          if (desktopChords === true) window.removeEventListener("keyup", recorder.keyup, true);
        };
      }, [active, commit, cancel, t, desktopChords]);
      (0, import_react3.useEffect)(() => {
        if (!active) return void 0;
        const handler = (event) => {
          if (rowRef.current !== null && !rowRef.current.contains(event.target)) cancel();
        };
        document.addEventListener("focusin", handler, true);
        return () => document.removeEventListener("focusin", handler, true);
      }, [active, cancel]);
      (0, import_react3.useEffect)(() => {
        const focusWasLost = document.activeElement === null || document.activeElement === document.body;
        if (wasActive.current && !active && recordingId === void 0 && focusWasLost) {
          rowButtonRef.current?.focus?.();
        }
        wasActive.current = active;
      }, [active, recordingId]);
      (0, import_react3.useEffect)(() => {
        if (feedback?.tone !== "ok") return void 0;
        const timer = setTimeout(() => setFeedback(void 0), 2400);
        return () => clearTimeout(timer);
      }, [feedback]);
      const conflict = (0, import_react3.useMemo)(() => {
        if (row.binding === null || row.binding === void 0) return [];
        const conflicts = describeBinding?.(row.binding)?.conflicts ?? [];
        return conflicts.filter((id) => id !== row.id).map((id) => nameOf(id));
      }, [row.binding, row.id, describeBinding, nameOf]);
      const issue = row.issue ?? void 0;
      const issueText = issue === "reserved" ? t("row.reserved") : issue === "unsupported-browser" ? t("row.unsupported") : issue === "modifier-required" ? t("row.needsModifier") : issue === "unsupported-key" ? t("row.unsupportedKey") : void 0;
      const conflictText = conflict.length > 0 ? t("row.conflict", { ids: conflict.join(", ") }) : void 0;
      const start = () => {
        setFeedback(void 0);
        setRecordingId(row.id);
      };
      const run = (0, import_react3.useCallback)(
        async (operation) => {
          setBusy(true);
          try {
            finish(await save(row.id, operation));
          } finally {
            setBusy(false);
          }
        },
        [finish, row.id, save]
      );
      return (0, import_react3.createElement)(
        "div",
        {
          ref: rowRef,
          className: active ? `${CSS2.row} ${CSS2.rowRecording}` : CSS2.row,
          "data-recording": active ? "true" : void 0
        },
        active ? null : (0, import_react3.createElement)("button", {
          type: "button",
          ref: rowButtonRef,
          className: CSS2.rowButton,
          "aria-label": t("row.edit", { label: name }),
          disabled: busy,
          onClick: start
        }),
        (0, import_react3.createElement)(
          "div",
          { className: CSS2.rowText },
          (0, import_react3.createElement)("div", { className: CSS2.rowTitle }, name),
          active ? (0, import_react3.createElement)("p", { className: CSS2.rowHint, role: "status" }, t("row.recordHint")) : null,
          feedback === void 0 ? null : (0, import_react3.createElement)(
            "p",
            {
              className: feedback.tone === "error" ? `${CSS2.rowHint} ${CSS2.rowHintError}` : `${CSS2.rowHint} ${CSS2.rowHintOk}`,
              role: feedback.tone === "error" ? "alert" : "status"
            },
            feedback.text
          ),
          issueText === void 0 ? null : (0, import_react3.createElement)("p", { className: `${CSS2.rowHint} ${CSS2.rowHintError}` }, issueText),
          conflictText === void 0 ? null : (0, import_react3.createElement)("p", { className: CSS2.rowHint }, conflictText)
        ),
        (0, import_react3.createElement)(
          "div",
          { className: CSS2.control },
          active ? (0, import_react3.createElement)("span", { className: `${CSS2.keys} ${CSS2.recording}` }, t("row.recording")) : keycaps(row.keys, t),
          active ? (0, import_react3.createElement)("button", { type: "button", className: CSS2.button, onClick: cancel, autoFocus: true }, t("row.cancel")) : (0, import_react3.createElement)("span", { className: `${CSS2.button} ${CSS2.buttonQuiet}`, "aria-hidden": "true" }, t("row.change")),
          !active && row.modified === true ? (0, import_react3.createElement)(
            "button",
            {
              type: "button",
              className: `${CSS2.button} ${CSS2.buttonQuiet}`,
              "aria-label": t("row.restoreLabel", { label: name }),
              disabled: busy,
              onClick: () => {
                void run("reset");
              }
            },
            t("row.restore")
          ) : null,
          !active && row.binding !== null && row.binding !== void 0 ? (0, import_react3.createElement)(
            "button",
            {
              type: "button",
              className: `${CSS2.button} ${CSS2.buttonQuiet}`,
              "aria-label": t("row.removeLabel", { label: name }),
              disabled: busy,
              onClick: () => {
                void run("clear");
              }
            },
            t("row.remove")
          ) : null
        )
      );
    }
    function ReferenceRow(props) {
      const { row, t } = props;
      return (0, import_react3.createElement)(
        "div",
        { className: CSS2.row },
        (0, import_react3.createElement)(
          "div",
          { className: CSS2.rowText },
          (0, import_react3.createElement)("div", { className: CSS2.rowTitle }, labelText(row.label) || row.id)
        ),
        (0, import_react3.createElement)("div", { className: CSS2.control }, keycaps(row.keys, t))
      );
    }
    function Section(props) {
      const { title, description, count, action, name, children } = props;
      const headingId = (0, import_react3.useId)();
      return (0, import_react3.createElement)(
        "section",
        { className: CSS2.section, "aria-labelledby": headingId, "data-shortcut-section": name },
        (0, import_react3.createElement)(
          "div",
          { className: CSS2.sectionHead },
          (0, import_react3.createElement)("h3", { id: headingId, className: CSS2.sectionTitle }, title),
          count === void 0 ? null : (0, import_react3.createElement)("span", { className: CSS2.count, "aria-hidden": "true" }, String(count)),
          action ?? null
        ),
        description === void 0 ? null : (0, import_react3.createElement)("p", { className: CSS2.sectionText }, description),
        children
      );
    }
    var EMPTY_FIXED_CATALOG = Object.freeze([]);
    function subscribeNoFixed() {
      return () => {
      };
    }
    function getNoFixed() {
      return EMPTY_FIXED_CATALOG;
    }
    function createSettingsPage(service) {
      return function KeyboardShortcutPage(props) {
        const { t } = props;
        const [recordingId, setRecordingId] = (0, import_react3.useState)(void 0);
        const [query, setQuery] = (0, import_react3.useState)("");
        const [referenceOpen, setReferenceOpen] = (0, import_react3.useState)(false);
        const searchRef = (0, import_react3.useRef)(null);
        const referenceId = (0, import_react3.useId)();
        const catalog = (0, import_react3.useSyncExternalStore)(service.subscribeCatalog, service.getCatalog, service.getCatalog);
        const prefs = (0, import_react3.useSyncExternalStore)(service.subscribePrefs, service.getPrefs, service.getPrefs);
        const fixedCatalog = (0, import_react3.useSyncExternalStore)(
          service.subscribeFixedCatalog ?? subscribeNoFixed,
          service.getFixedCatalog ?? getNoFixed,
          service.getFixedCatalog ?? getNoFixed
        );
        const desktopChords = service.runtime === "desktop" && (service.platform === "windows" || service.platform === "macos");
        (0, import_react3.useEffect)(() => {
          if (typeof document === "undefined") return void 0;
          return injectStyles(document);
        }, []);
        (0, import_react3.useEffect)(() => {
          void service.setRecording(recordingId !== void 0);
          return () => {
            if (recordingId !== void 0) void service.setRecording(false);
          };
        }, [recordingId]);
        const rows = (0, import_react3.useMemo)(() => {
          void catalog;
          void prefs;
          return typeof service.ownedRows === "function" ? service.ownedRows() : [];
        }, [catalog, prefs, service]);
        const others = (0, import_react3.useMemo)(() => {
          void catalog;
          void prefs;
          void fixedCatalog;
          return typeof service.foreignRows === "function" ? service.foreignRows() : [];
        }, [catalog, prefs, fixedCatalog, service]);
        const fixed = (0, import_react3.useMemo)(
          () => typeof service.fixedKeys === "function" ? service.fixedKeys() : [],
          [service, t]
        );
        const labelsById = (0, import_react3.useMemo)(() => {
          const map = /* @__PURE__ */ new Map();
          const list = Array.isArray(catalog) ? catalog : [];
          for (const row of list) {
            const label = labelText(row?.label);
            if (label !== "") map.set(row.id, label);
          }
          for (const row of rows) {
            const label = labelText(row?.label);
            if (label !== "") map.set(row.id, label);
          }
          for (const row of Array.isArray(fixedCatalog) ? fixedCatalog : []) {
            const label = labelText(row?.label);
            if (label !== "") map.set(row.id, label);
          }
          return map;
        }, [catalog, rows, fixedCatalog]);
        const nameOf = (0, import_react3.useCallback)((id) => labelsById.get(id) ?? id, [labelsById]);
        const filtering = query.trim() !== "";
        const shownRows = filtering ? rows.filter((row) => matchesQuery(row, query)) : rows;
        const shownFixed = filtering ? fixed.filter((row) => matchesQuery(row, query)) : fixed;
        const shownOthers = filtering ? others.filter((row) => matchesQuery(row, query)) : others;
        const totalMatches = shownRows.length + shownFixed.length + shownOthers.length;
        const modifiedCount = rows.filter((row) => row.modified === true).length;
        const unboundDefaultCount = rows.filter((row) => (row.binding === null || row.binding === void 0) && row.modified !== true).length;
        return (0, import_react3.createElement)(
          "div",
          { className: CSS2.root },
          (0, import_react3.createElement)(
            "header",
            { className: CSS2.header },
            (0, import_react3.createElement)(
              "div",
              { className: CSS2.titleRow },
              (0, import_react3.createElement)("h2", { className: CSS2.title }, t("page.title")),
              modifiedCount > 0 ? (0, import_react3.createElement)("span", { className: CSS2.modified }, t("page.modified", { count: modifiedCount })) : null
            ),
            (0, import_react3.createElement)("p", { className: CSS2.intro }, t("page.description"))
          ),
          (0, import_react3.createElement)(SearchField, { query, onChange: setQuery, inputRef: searchRef, t }),
          filtering ? (0, import_react3.createElement)(
            "p",
            { className: CSS2.searchSummary, role: "status" },
            totalMatches === 0 ? t("search.empty") : t("search.results", { count: totalMatches })
          ) : null,
          filtering && shownRows.length === 0 ? null : (0, import_react3.createElement)(
            Section,
            {
              title: t("section.plugin.title"),
              description: t("section.plugin.description"),
              count: shownRows.length,
              name: "plugin"
            },
            !filtering && unboundDefaultCount > 0 ? (0, import_react3.createElement)("p", { className: CSS2.note }, t("section.plugin.unboundNote", { count: unboundDefaultCount })) : null,
            shownRows.length === 0 ? (0, import_react3.createElement)("p", { className: CSS2.empty }, t("section.empty")) : (0, import_react3.createElement)(
              "div",
              { className: CSS2.card },
              shownRows.map(
                (row) => (0, import_react3.createElement)(EditableRow, {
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
          filtering ? null : (0, import_react3.createElement)(
            Section,
            {
              title: t("section.input.title"),
              description: t("section.input.description"),
              name: "input"
            },
            (0, import_react3.createElement)(
              "div",
              { className: CSS2.card },
              (0, import_react3.createElement)(PreferenceRow, {
                label: t("input.optimize.label"),
                description: t("input.optimize.description"),
                value: prefs.optimizeComposerKeys === true,
                preference: "optimizeComposerKeys",
                onChange: (next) => {
                  service.setPref("optimizeComposerKeys", next);
                }
              }),
              (0, import_react3.createElement)(PreferenceRow, {
                label: t("input.takeover.label"),
                description: t("input.takeover.description"),
                value: prefs.takeOverShortcutKey === true,
                preference: "takeOverShortcutKey",
                onChange: (next) => {
                  service.setPref("takeOverShortcutKey", next);
                }
              })
            )
          ),
          filtering && shownFixed.length === 0 ? null : (0, import_react3.createElement)(
            Section,
            {
              title: t("section.fixed.title"),
              description: t("section.fixed.description"),
              count: shownFixed.length,
              name: "fixed"
            },
            shownFixed.length === 0 ? (0, import_react3.createElement)("p", { className: CSS2.empty }, t("section.empty")) : (0, import_react3.createElement)(
              "div",
              { className: CSS2.card },
              shownFixed.map((row) => (0, import_react3.createElement)(ReferenceRow, { key: row.id, row, t }))
            )
          ),
          filtering && shownOthers.length === 0 ? null : (0, import_react3.createElement)(
            Section,
            {
              title: t("section.core.title"),
              description: t("section.core.description"),
              count: shownOthers.length,
              name: "core",
              action: filtering ? null : (0, import_react3.createElement)(
                "button",
                {
                  type: "button",
                  className: referenceOpen ? `${CSS2.disclosure} ${CSS2.disclosureOpen}` : CSS2.disclosure,
                  "aria-expanded": referenceOpen,
                  "aria-controls": referenceId,
                  onClick: () => setReferenceOpen((open) => !open)
                },
                referenceOpen ? t("section.core.collapse") : t("section.core.expand", { count: shownOthers.length }),
                (0, import_react3.createElement)(
                  "svg",
                  { width: 10, height: 10, viewBox: "0 0 10 10", fill: "none", "aria-hidden": "true" },
                  (0, import_react3.createElement)("path", {
                    d: "m2 4 3 3 3-3",
                    stroke: "currentColor",
                    strokeWidth: 1.2,
                    strokeLinecap: "round",
                    strokeLinejoin: "round"
                  })
                )
              )
            },
            (0, import_react3.createElement)(
              "div",
              {
                className: CSS2.card,
                id: referenceId,
                hidden: !filtering && !referenceOpen
              },
              shownOthers.length === 0 ? (0, import_react3.createElement)("p", { className: CSS2.empty }, t("section.empty")) : shownOthers.map((row) => (0, import_react3.createElement)(ReferenceRow, { key: row.id, row, t }))
            )
          )
        );
      };
    }

    // src/client/open-settings.js
    var SECTION_ID = "keyboard-shortcut";
    var OPEN_COMMAND_ID = "keyboard-shortcut.open";
    var BUILTIN_COMMAND_ID = "shortcuts.open";
    var SHORTCUT_BINDING = { code: "Slash", modifiers: ["primary"] };
    var SHORTCUT_MODAL_SELECTOR = '[data-shortcut-modal="shortcuts"]';
    var WRITE_ATTEMPTS = 4;
    async function openShortcutSection(ctx) {
      let navigation;
      try {
        navigation = ctx.get?.("settingsNavigation");
      } catch {
        return false;
      }
      if (typeof navigation?.open !== "function") return false;
      navigation.open({ section: SECTION_ID });
      return true;
    }
    function closeShortcutReference(doc = typeof document === "undefined" ? void 0 : document) {
      if (doc === void 0 || doc === null) return false;
      let panel;
      try {
        panel = doc.querySelector?.(SHORTCUT_MODAL_SELECTOR);
      } catch {
        panel = null;
      }
      if (panel === null || panel === void 0) return false;
      try {
        const Keyboard = doc.defaultView?.KeyboardEvent ?? globalThis.KeyboardEvent;
        if (typeof Keyboard === "function" && typeof doc.dispatchEvent === "function") {
          const event = new Keyboard("keydown", { key: "Escape", bubbles: true, cancelable: true });
          if (doc.dispatchEvent(event) === false) return true;
        }
      } catch {
      }
      try {
        const button = panel.querySelector?.("header button") ?? panel.querySelector?.("button");
        if (button !== null && button !== void 0 && typeof button.click === "function") {
          button.click();
          return true;
        }
      } catch {
      }
      return false;
    }
    function catalogById(ctx) {
      const rows = ctx.shortcuts?.catalog?.getSnapshot?.();
      if (!Array.isArray(rows)) return void 0;
      return new Map(rows.map((row) => [row.id, row]));
    }
    function isWantedBinding(row) {
      const binding = row?.binding;
      if (binding === void 0 || binding === null) return false;
      if (binding.code !== "Slash") return false;
      if (binding.secondCode !== void 0) return false;
      return Array.isArray(binding.modifiers) && binding.modifiers.length === 1 && ["control", "meta"].includes(binding.modifiers[0]);
    }
    async function writeShortcut(ctx, edit) {
      const shortcuts = ctx.shortcuts;
      if (typeof shortcuts?.edit !== "function") return "unavailable";
      for (let attempt = 0; attempt < WRITE_ATTEMPTS; attempt += 1) {
        const snapshot = shortcuts.config.getSnapshot();
        if (snapshot.status === "loading") {
          await new Promise((resolve) => setTimeout(resolve, 50));
          continue;
        }
        if (snapshot.status === "unreadable") return "unreadable";
        const result = await shortcuts.edit(edit, snapshot.revision);
        if (result.status === "saved") return "saved";
        if (result.status !== "stale") return result.status;
      }
      return "stale";
    }
    async function reconcileShortcutKey(ctx, enabled) {
      const rows = catalogById(ctx);
      if (rows === void 0) return "unavailable";
      const mine = rows.get(OPEN_COMMAND_ID);
      const builtin = rows.get(BUILTIN_COMMAND_ID);
      if (mine === void 0) return "not-registered";
      const mineIsBound = isWantedBinding(mine);
      const builtinHolds = isWantedBinding(builtin);
      if (!enabled) {
        if (mine.modified !== true && builtin?.modified !== true) return "done";
        const released = await writeShortcut(ctx, { type: "reset", id: OPEN_COMMAND_ID });
        if (released !== "saved") return released;
        if (builtin?.modified === true) {
          const restored = await writeShortcut(ctx, { type: "reset", id: BUILTIN_COMMAND_ID });
          if (restored !== "saved") return restored;
        }
        return "done";
      }
      if (builtin === void 0) return "not-registered";
      if (mineIsBound && !builtinHolds) return "done";
      if (builtinHolds && builtin?.modified === true && !mineIsBound) return "skipped";
      if (builtinHolds) {
        const cleared = await writeShortcut(ctx, { type: "set", id: BUILTIN_COMMAND_ID, binding: null });
        if (cleared !== "saved") return cleared;
      }
      if (!mineIsBound) {
        const claimed = await writeShortcut(ctx, { type: "set", id: OPEN_COMMAND_ID, binding: SHORTCUT_BINDING });
        if (claimed !== "saved") return claimed;
      }
      return "done";
    }

    // src/client/platform.js
    function readPlatform(options = {}) {
      const nav = "navigator" in options ? options.navigator : globalThis.navigator;
      let device = "";
      try {
        device = typeof nav?.platform === "string" ? nav.platform : "";
      } catch {
        device = "";
      }
      if (/darwin|mac|iphone|ipad/iu.test(device)) return "macos";
      if (/win/iu.test(device)) return "windows";
      return "linux";
    }

    // src/client/bindings.js
    var MODIFIER_ORDER = ["control", "alt", "shift", "meta"];
    var DEFAULT_BINDINGS = {
      "keyboard-shortcut.cycle-permission": {
        "desktop:windows": { code: "KeyQ", modifiers: ["control"] },
        "desktop:macos": { code: "KeyQ", modifiers: ["control"] }
      },
      "keyboard-shortcut.effort-down": {
        "desktop:windows": { code: "Digit1", modifiers: ["control"] },
        "desktop:macos": { code: "Digit1", modifiers: ["control"] },
        "desktop:linux": { code: "Digit1", modifiers: ["control"] }
      },
      "keyboard-shortcut.effort-up": {
        "desktop:windows": { code: "Digit2", modifiers: ["control"] },
        "desktop:macos": { code: "Digit2", modifiers: ["control"] },
        "desktop:linux": { code: "Digit2", modifiers: ["control"] }
      },
      "keyboard-shortcut.status-page": {
        "desktop:windows": { code: "KeyA", modifiers: ["alt"] },
        "desktop:macos": { code: "KeyA", modifiers: ["alt"] },
        "desktop:linux": { code: "KeyA", modifiers: ["alt"] }
      },
      "keyboard-shortcut.toggle-todos": {
        "desktop:windows": { code: "KeyL", modifiers: ["control"] },
        "desktop:macos": { code: "KeyL", modifiers: ["control"] },
        "desktop:linux": { code: "KeyL", modifiers: ["control"] }
      }
    };
    var DEFAULTED_COMMANDS = Object.keys(DEFAULT_BINDINGS);
    function normalizeBinding(binding, platform) {
      if (binding === null || binding === void 0) return null;
      const codes = [binding.code, ...binding.secondCode === void 0 ? [] : [binding.secondCode]];
      codes.sort();
      const expanded = new Set(
        (Array.isArray(binding.modifiers) ? binding.modifiers : []).map(
          (modifier) => modifier === "primary" ? platform === "macos" ? "meta" : "control" : modifier
        )
      );
      return {
        code: codes[0],
        ...codes[1] === void 0 ? {} : { secondCode: codes[1] },
        modifiers: MODIFIER_ORDER.filter((modifier) => expanded.has(modifier))
      };
    }

    // src/client/index.js
    var inject = ["slots", "locale", "shortcuts"];
    var SECTION_ORDER = 5;
    var OWNED_COMMANDS = [OPEN_COMMAND_ID, ...DEFAULTED_COMMANDS];
    var REGIONS = ["page", "editable"];
    var RECONCILE_ATTEMPTS = 20;
    var RECONCILE_DELAY_MS = 250;
    var WRITE_ATTEMPTS2 = 4;
    var NAV_KEYS = [
      { id: "nav.keyboard-shortcut.previous", code: "PageUp", cap: "PgUp", labelKey: "command.previousInput" },
      { id: "nav.keyboard-shortcut.next", code: "PageDown", cap: "PgDn", labelKey: "command.nextInput" }
    ];
    function activeSessionId(ctx) {
      const current = ctx.get("uiSession")?.adapter?.current?.getSnapshot?.();
      if (typeof current?.key === "string") return current.key;
      const sessions = ctx.get("sessions");
      const list = sessions?.list?.getSnapshot?.();
      const ids = list?.byId === void 0 ? [] : Object.keys(list.byId);
      return ids[0];
    }
    function sessionFace(ctx, sessionId) {
      if (sessionId === void 0) return void 0;
      return ctx.get("sessions")?.binding?.(sessionId)?.session;
    }
    function apply(ctx) {
      const doc = typeof document === "undefined" ? void 0 : document;
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), "keyboard-shortcut: dictionaries");
      const t = ctx.locale.bind(NS);
      const sectionLabel = () => t("nav.title");
      const warn = (message, error) => {
        if (typeof ctx.logger?.warn === "function") ctx.logger.warn(message, error);
        else console.warn(`[dsh-keyboard-shortcut] ${message}`, error);
      };
      const platform = ctx.shortcuts.platform ?? readPlatform();
      const runtime = ctx.shortcuts.runtime ?? "web";
      const prefs = createPrefs(safeStorage2());
      if (typeof window !== "undefined") {
        const onStorage = (event) => {
          prefs.adopt(event);
        };
        window.addEventListener("storage", onStorage);
        ctx.effect(
          () => () => {
            window.removeEventListener("storage", onStorage);
          },
          "keyboard-shortcut: cross-tab preferences"
        );
      }
      const notices = createNotices();
      ctx.effect(() => () => {
        notices.dispose();
      }, "keyboard-shortcut: notices");
      ctx.slots.inject(
        "shell.overlay",
        () => ctx.slots.register(
          { name: "shell.overlay", id: "keyboard-shortcut-notices", order: 100 },
          createNoticeOverlay(notices)
        )
      );
      const permissionCatalog = createPermissionCatalog(ctx);
      ctx.effect(() => () => {
        permissionCatalog.dispose();
      }, "keyboard-shortcut: permission catalog");
      const report = (error, fallbackKey) => {
        if (fallbackKey !== void 0 && error?.code === "effort-at-top") {
          notices.show(t("toast.effortAtTop"));
          return;
        }
        if (fallbackKey !== void 0 && error?.code === "effort-at-bottom") {
          notices.show(t("toast.effortAtBottom"));
          return;
        }
        console.error("[dsh-keyboard-shortcut]", error);
        if (fallbackKey !== void 0) notices.show(t(fallbackKey));
      };
      const currentSessionId = () => activeSessionId(ctx);
      const actions = /* @__PURE__ */ new Map();
      actions.set("keyboard-shortcut.cycle-permission", {
        available: () => sessionFace(ctx, currentSessionId()) === void 0 ? "toast.noSession" : void 0,
        run: () => {
          const session = sessionFace(ctx, currentSessionId());
          if (session === void 0) return;
          void cyclePermissionMode(ctx, permissionCatalog, session).then(
            (outcome) => {
              const name = permissionLabel(permissionCatalog, outcome.option.value);
              if (outcome.status === "risky") {
                notices.show(t("toast.permissionRisky", { name }));
                return;
              }
              notices.show(t("toast.permission", { name }));
            },
            (error) => {
              report(error, "toast.permissionUnavailable");
            }
          );
        }
      });
      const effortAction = (delta, toastKey) => ({
        available: () => {
          const sessionId = currentSessionId();
          const sessions = ctx.get("sessions");
          if (sessionId === void 0 || sessions?.binding?.(sessionId) === void 0) return "toast.noSession";
          const address = sessions.subagentAddress?.(sessionId);
          if (address !== void 0 && address.mode !== "continuable") return "toast.effortUnavailable";
          if (ctx.get("modelDirectories") === void 0) return "toast.effortUnavailable";
          return void 0;
        },
        run: () => {
          const sessionId = currentSessionId();
          if (sessionId === void 0) return;
          void stepEffort(ctx, sessionId, delta).then(
            (name) => {
              notices.show(t(toastKey, { name }));
            },
            (error) => {
              report(error, "toast.effortUnavailable");
            }
          );
        }
      });
      actions.set("keyboard-shortcut.effort-down", effortAction(-1, "toast.effortDown"));
      actions.set("keyboard-shortcut.effort-up", effortAction(1, "toast.effortUp"));
      actions.set("keyboard-shortcut.status-page", {
        // `sidebarRight` is a reflect-provided service, not an injected one: it is
        // read with `ctx.get` at the moment the key is pressed, so the plugin still
        // loads in a composition whose sidebar was never mounted.
        available: () => ctx.get("sidebarRight") === void 0 ? "toast.sidebarUnavailable" : void 0,
        run: () => {
          const sidebar = ctx.get("sidebarRight");
          if (sidebar === void 0) return;
          try {
            const outcome = openStatusPage(sidebar);
            if (outcome === "no-sidebar") notices.show(t("toast.sidebarUnavailable"));
            else if (outcome === "no-session") notices.show(t("toast.noSession"));
          } catch (error) {
            report(error, "toast.sidebarUnavailable");
          }
        }
      });
      actions.set("keyboard-shortcut.toggle-todos", {
        // The panel only exists while the session has a task list, and the list is
        // drawn in the composer region, so a blocked resolution here would be a
        // lie: the key is accepted and the run reports whether there was a list.
        available: () => doc === void 0 ? "toast.todoUnavailable" : void 0,
        run: () => {
          if (doc === void 0) return;
          try {
            if (toggleTodoList(doc) === "unavailable") notices.show(t("toast.todoUnavailable"));
          } catch (error) {
            report(error, "toast.todoUnavailable");
          }
        }
      });
      actions.set(OPEN_COMMAND_ID, {
        available: () => void 0,
        run: () => {
          void openShortcutSection(ctx).catch((error) => {
            warn("could not open the shortcut settings", error);
          });
        }
      });
      const runAction = (id) => {
        const action = actions.get(id);
        if (action === void 0) return;
        const blocked = action.available();
        if (blocked !== void 0) {
          notices.show(t(blocked));
          return;
        }
        try {
          action.run();
        } catch (error) {
          report(error);
        }
      };
      const register = (command2) => {
        try {
          ctx.effect(() => ctx.shortcuts.register(command2), `keyboard-shortcut: ${command2.id}`);
        } catch (error) {
          warn(`command "${command2.id}" was not registered`, error);
        }
      };
      const resolveOpen = (context) => {
        const modal = context?.modal ?? null;
        if (modal === "shortcuts") {
          return {
            status: "handled",
            run: () => {
              closeShortcutReference();
            }
          };
        }
        if (modal !== null && modal !== "settings") return { status: "blocked", reason: "modal" };
        return {
          status: "handled",
          run: () => {
            runAction(OPEN_COMMAND_ID);
          }
        };
      };
      const command = (id, labelKey, aliases) => ({
        id,
        label: () => t(labelKey),
        aliases,
        defaults: DEFAULT_BINDINGS[id] ?? {},
        regions: REGIONS,
        modals: id === OPEN_COMMAND_ID ? ["settings", "shortcuts"] : [],
        resolve: (context) => {
          if (id === OPEN_COMMAND_ID) return resolveOpen(context);
          const action = actions.get(id);
          if (action === void 0) return { status: "blocked", reason: t("toast.noSession") };
          const blocked = action.available();
          if (blocked !== void 0) return { status: "blocked", reason: t(blocked) };
          return {
            status: "handled",
            run: () => {
              runAction(id);
            }
          };
        }
      });
      register(command(OPEN_COMMAND_ID, "command.openSettings", ["keyboard shortcuts", "keybindings", "hotkeys"]));
      register(
        command("keyboard-shortcut.cycle-permission", "command.cyclePermission", ["permission", "sandbox", "approval"])
      );
      register(command("keyboard-shortcut.effort-down", "command.effortDown", ["reasoning effort", "thinking level"]));
      register(command("keyboard-shortcut.effort-up", "command.effortUp", ["reasoning effort", "thinking level"]));
      register(command("keyboard-shortcut.status-page", "command.statusPage", ["status", "deepseek status", "service status"]));
      register(command("keyboard-shortcut.toggle-todos", "command.toggleTodos", ["todo", "task list", "checklist"]));
      const catalogById2 = () => {
        const rows = ctx.shortcuts?.catalog?.getSnapshot?.();
        return Array.isArray(rows) ? new Map(rows.map((row) => [row.id, row])) : /* @__PURE__ */ new Map();
      };
      const describe = (binding) => {
        try {
          const described = ctx.shortcuts.describeBinding(binding);
          return {
            binding: described?.binding ?? null,
            issue: described?.issue ?? null,
            conflicts: described?.conflicts ?? []
          };
        } catch {
          return { binding: null, issue: "unsupported-key", conflicts: [] };
        }
      };
      ctx.effect(
        () => ctx.shortcuts.observeFixedInput((input) => {
          if (input.type !== "keydown") return;
          const { gesture, context } = input;
          if (gesture.composing || gesture.defaultPrevented) return;
          if (gesture.alt || gesture.control || gesture.meta || gesture.shift) return;
          if (gesture.code !== "PageUp" && gesture.code !== "PageDown") return;
          if (context.modal !== null) return;
          if (context.region === "terminal") return;
          if (doc === void 0) return;
          input.consume();
          const delta = gesture.code === "PageUp" ? -1 : 1;
          void navigateInput(doc, delta).then(
            (outcome) => {
              if (outcome === "edge") {
                notices.show(t("toast.navAtEdge", { direction: t(delta < 0 ? "toast.previous" : "toast.next") }));
              } else if (outcome === "unavailable") {
                notices.show(t("toast.navUnavailable"));
              }
            },
            (error) => {
              report(error, "toast.navUnavailable");
            }
          );
        }),
        "keyboard-shortcut: prompt navigation"
      );
      if (doc !== void 0) {
        ctx.effect(
          () => installComposerKeys(doc, () => prefs.getSnapshot().optimizeComposerKeys === true),
          "keyboard-shortcut: composer keys"
        );
      }
      const service = createService({
        ctx,
        prefs,
        platform,
        runtime,
        t,
        warn,
        catalogById: catalogById2,
        describe
      });
      ctx.slots.inject(
        "settings.section",
        () => ctx.slots.register(
          {
            name: "settings.section",
            id: SECTION_ID,
            order: SECTION_ORDER,
            label: sectionLabel,
            locale: NS
          },
          createSettingsPage(service)
        )
      );
      ctx.slots.inject(
        "settings.section.icon",
        () => ctx.slots.register({ name: "settings.section.icon", id: SECTION_ID }, KeyboardIcon)
      );
      let wanted = prefs.getSnapshot().takeOverShortcutKey === true;
      let reconciling = false;
      let settled;
      let retryTimer;
      const clearRetry = () => {
        if (retryTimer !== void 0) {
          clearTimeout(retryTimer);
          retryTimer = void 0;
        }
      };
      const reconcileWhenReady = (attempt) => {
        clearRetry();
        if (reconciling) return;
        reconciling = true;
        const target = wanted;
        void reconcileShortcutKey(ctx, target).then((outcome) => {
          reconciling = false;
          if (wanted !== target) {
            settled = void 0;
            reconcileWhenReady(0);
            return;
          }
          settled = outcome;
          if (outcome === "done" || outcome === "skipped") return;
          if (attempt >= RECONCILE_ATTEMPTS) {
            if (outcome !== "not-registered") {
              warn(`Ctrl+/ was left with its built-in binding (${outcome})`);
            }
            return;
          }
          retryTimer = setTimeout(() => {
            retryTimer = void 0;
            reconcileWhenReady(attempt + 1);
          }, RECONCILE_DELAY_MS);
        });
      };
      ctx.effect(
        () => prefs.subscribe(() => {
          const next = prefs.getSnapshot().takeOverShortcutKey === true;
          if (next === wanted) return;
          wanted = next;
          settled = void 0;
          reconcileWhenReady(0);
        }),
        "keyboard-shortcut: shortcut ownership"
      );
      ctx.effect(() => {
        const catalog = ctx.shortcuts?.catalog;
        if (typeof catalog?.subscribe !== "function") return () => {
        };
        return catalog.subscribe(() => {
          if (!wanted || reconciling) return;
          if (settled === "done" || settled === "skipped") return;
          reconcileWhenReady(0);
        });
      }, "keyboard-shortcut: shortcut catalog changes");
      ctx.effect(
        () => () => {
          clearRetry();
        },
        "keyboard-shortcut: shortcut retry timer"
      );
      if (wanted) reconcileWhenReady(0);
    }
    function createService(deps) {
      const { ctx, prefs, platform, runtime = "web", t, warn, catalogById: catalogById2, describe } = deps;
      const EMPTY_FIXED = Object.freeze([]);
      const fixedCatalogSnapshot = () => {
        try {
          const rows = ctx.shortcuts?.fixedCatalog?.getSnapshot?.();
          return Array.isArray(rows) ? rows : EMPTY_FIXED;
        } catch {
          return EMPTY_FIXED;
        }
      };
      const writeEdit = async (edit) => {
        for (let attempt = 0; attempt < WRITE_ATTEMPTS2; attempt += 1) {
          const snapshot = ctx.shortcuts.config.getSnapshot();
          if (snapshot.status === "loading") {
            await new Promise((resolve) => {
              setTimeout(resolve, 50);
            });
            continue;
          }
          if (snapshot.status === "unreadable") return { status: "unreadable" };
          const result = await ctx.shortcuts.edit(edit, snapshot.revision);
          if (result.status !== "stale") return result;
        }
        return { status: "stale" };
      };
      const ownedRow = (id) => {
        const row = catalogById2().get(id);
        return {
          id,
          label: row?.label ?? (() => id),
          binding: row?.binding ?? null,
          keys: row?.keys ?? [],
          modified: row?.modified === true,
          issue: row?.issue ?? null,
          conflicts: row?.conflicts ?? []
        };
      };
      return {
        /** Command ids editable from the page. */
        ownedCommandIds: new Set(OWNED_COMMANDS),
        /** Device profile the registry classified this window as. */
        platform,
        /** Application shell (`desktop` or `web`) the registry classified. */
        runtime,
        /**
         * Fixed keys this plugin handles outside the shortcut registry.
         *
         * They have no catalog row — the registry cannot hold their codes — so the
         * page reads them from here. They are shown as reference rows because a
         * binding that cannot be registered cannot be rebound either.
         *
         * @returns One entry per fixed key, localized at read time.
         */
        fixedKeys: () => NAV_KEYS.map((key) => ({
          id: key.id,
          label: t(key.labelKey),
          keys: [key.cap]
        })),
        /**
         * The effective rows for the commands this plugin owns.
         *
         * @returns One row per owned command, in the plugin's declared order (the
         * open-settings command first, then the shortcuts it was built around).
         */
        ownedRows: () => OWNED_COMMANDS.map(ownedRow),
        /**
         * The rows owned by other plugins and by DSH itself.
         *
         * DSH 0.4.0 publishes fixed actions separately in `ctx.shortcuts.fixedCatalog`
         * (menu and input reservations such as `fixed.slash` or `fontSize.increase`).
         * They have no editable catalog row, so they are appended here as read-only
         * reference rows and are never offered as editable rows.
         *
         * @returns The catalog minus this plugin's own commands, plus the fixed
         * reference rows, sorted by id.
         */
        foreignRows: () => {
          const rows = ctx.shortcuts?.catalog?.getSnapshot?.();
          const list = Array.isArray(rows) ? rows : [];
          const foreign = list.filter((row) => !OWNED_COMMANDS.includes(row.id));
          const fixed = fixedCatalogSnapshot().filter((row) => row?.id !== void 0 && !OWNED_COMMANDS.includes(row.id)).map((row) => ({
            id: row.id,
            label: row.label,
            keys: Array.isArray(row.keys) ? row.keys : [],
            aliases: [],
            binding: null,
            modified: false,
            issue: null,
            conflicts: []
          }));
          return [...foreign, ...fixed].sort((left, right) => left.id.localeCompare(right.id));
        },
        getCatalog: () => ctx.shortcuts.catalog.getSnapshot(),
        subscribeCatalog: (listener) => ctx.shortcuts.catalog.subscribe(listener),
        /**
         * Read the registry's read-only fixed-action catalog.
         *
         * @returns The fixed rows, or a stable empty array when the service is absent.
         */
        getFixedCatalog: () => fixedCatalogSnapshot(),
        /**
         * Subscribe to the registry's fixed-action catalog.
         *
         * @param listener - Called when the fixed catalog changes.
         * @returns A disposer; a no-op when the service is absent.
         */
        subscribeFixedCatalog: (listener) => {
          try {
            const off = ctx.shortcuts?.fixedCatalog?.subscribe?.(listener);
            return typeof off === "function" ? off : () => {
            };
          } catch {
            return () => {
            };
          }
        },
        getPrefs: () => prefs.getSnapshot(),
        subscribePrefs: (listener) => prefs.subscribe(listener),
        setPref: (key, value) => {
          prefs.set(key, value);
        },
        describeBinding: (binding) => ctx.shortcuts.describeBinding(binding),
        /**
         * Persist one binding change.
         *
         * The registry is the only writer, so there are two outcomes: it takes the
         * combination, or it refuses it and the page reports the classification
         * instead of one generic sentence. A conflict is checked first because
         * "another command already holds this" is the actionable answer, and it is
         * a property of the combination rather than of its owner.
         *
         * @param id - Command id.
         * @param binding - The new binding, the string `'reset'` to restore the
         * declared default, or the string `'clear'` to leave the command unbound.
         * @returns A classified outcome: `{status: 'saved'}`, or a status with the
         * reason it was refused.
         */
        saveBinding: async (id, binding) => {
          if (!OWNED_COMMANDS.includes(id)) return { status: "not-owned" };
          if (binding === "reset") {
            if (catalogById2().get(id)?.modified !== true) return { status: "saved" };
            const result2 = await writeEdit({ type: "reset", id });
            if (result2.status !== "saved") return { status: result2.status };
            return { status: "saved" };
          }
          if (binding === "clear") {
            if (catalogById2().get(id)?.binding === null || catalogById2().get(id)?.binding === void 0) {
              return { status: "saved" };
            }
            const result2 = await writeEdit({ type: "set", id, binding: null });
            if (result2.status !== "saved") {
              return { status: result2.status, issue: result2.issue ?? void 0, conflicts: result2.conflicts };
            }
            return { status: "saved" };
          }
          const candidate = normalizeBinding(binding, platform);
          if (candidate === null) return { status: "refused", issue: "unsupported-key" };
          const described = describe(candidate);
          const conflicts = (described.conflicts ?? []).filter((value) => value !== id);
          if (conflicts.length > 0) return { status: "refused", issue: "conflict", conflicts };
          if (described.issue !== null && described.issue !== void 0) {
            return { status: "refused", issue: described.issue };
          }
          const result = await writeEdit({ type: "set", id, binding: described.binding ?? candidate });
          if (result.status !== "saved") {
            return { status: result.status, issue: result.issue ?? void 0, conflicts: result.conflicts };
          }
          return { status: "saved" };
        },
        /**
         * Suspend or resume the shortcut service's own interception.
         *
         * @param active - Whether a recorder is open.
         * @returns Nothing.
         */
        setRecording: async (active) => {
          try {
            await ctx.shortcuts.recording(active);
          } catch (error) {
            warn("could not change recording state", error);
          }
        }
      };
    }
    function safeStorage2() {
      try {
        return typeof localStorage === "undefined" ? void 0 : localStorage;
      } catch {
        return void 0;
      }
    }

    return module.exports
  },
})
