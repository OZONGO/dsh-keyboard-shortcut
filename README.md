# dsh-keyboard-shortcut

**为 DeepSeek Harness（DSH）提供键盘优先的操作控制。**

中文 | [English](README.en.md)

[![npm version](https://img.shields.io/npm/v/dsh-keyboard-shortcut.svg)](https://www.npmjs.com/package/dsh-keyboard-shortcut)
[![DSH](https://img.shields.io/badge/DSH-%5E0.4.0--rc.1-4d6bfe.svg)](https://github.com/deepseek-ai/deepseek-harness)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

本插件在 DSH 中增加 **设置 → 快捷键** 页面、6 个可改键命令、固定的输入跳转，以及可选的输入框 Enter 手势重映射。它复用 DSH 自己的快捷键注册表、设置壳层、权限目录、模型选择器、轮次导航条、任务清单和右侧边栏，而不是重新实现这些能力。

## 功能

- **快捷键设置页**：位于 **设置 → 快捷键**，支持搜索、分组卡片、行内保存反馈，以及 **清除**、**恢复默认** 操作。
- **6 个可改键命令**：打开本设置页、切换权限模式、降低或提高思考强度、打开 DeepSeek 服务状态页、展开或收起任务清单。
- **输入跳转**：使用 <kbd>PgUp</kbd> / <kbd>PgDn</kbd> 通过 DSH 自己的轮次导航条在轮次之间移动。
- **输入行为开关**：调整输入框的 Enter 手势，以及是否用 <kbd>Ctrl</kbd>+<kbd>/</kbd> 打开本设置页。
- **只读的应用快捷键参考**：在同一页查看 DSH 与其他插件注册的快捷键，便于理解冲突。
- **英文与简体中文界面**：跟随 DSH 的主题变量、语言和键盘约定。

## 环境要求

| 组件 | 要求 |
| --- | --- |
| DeepSeek Harness | `^0.4.0-rc.1` — 0.4 系列。不支持 DSH 0.3.x 及更早版本。 |
| Node.js | 开发与 CLI 使用需要 `^24.22.3 \|\| >=26.13.1`；与 DSH 0.4.0 自身的要求一致。 |
| React | `^19.3.1` 对等依赖，由 DSH 提供；插件自身不捆绑任何运行时依赖。 |

DSH Desktop 和 DSH Web 都受支持。在 Web 上，五个桌面端命令会注册且可改键，但默认不绑定，因为 DSH 的浏览器快捷键规则不接受它们的桌面组合。<kbd>Ctrl</kbd>+<kbd>/</kbd> 与两个翻页键在两边都可用。

## 安装

### dsh-market 插件市场（推荐）

若安装了 dsh-market 插件，在 **插件市场** 页面搜索 `dsh-keyboard-shortcut` 安装。

### 在 DSH Desktop 安装

1. 打开 **插件** 页面。
2. 选择 **添加插件**，安装 `dsh-keyboard-shortcut`。
3. 启用该 Bundle。如果 DSH 提示，请重新打开窗口或重启 DSH。

### 通过 CLI 安装（Web profile）

安装：
```bash
dsh plugin --profile <profile> add dsh-keyboard-shortcut
```

更新：
```bash
dsh plugin --profile <profile> update dsh-keyboard-shortcut
```

把 `<profile>` 换成目标 profile 名称（通常是 `web`），然后重启该 profile。

**DSH Desktop 的 `desktop` profile 由 Electron 应用自己管理**：请在桌面端的插件页（或 dsh-market）里安装； `dsh` 命令会拒绝管理 `desktop` profile。

从本地源码安装请使用 [docs/development.md](docs/development.md) 中的开发安装流程。`file:` 依赖会被复制而不是链接，因此修改源码后需要重新构建并复制产物。

## 快速上手

启用插件后，打开 **设置 → 快捷键**，或在接管开启时按 <kbd>Ctrl</kbd>+<kbd>/</kbd>（macOS 为 <kbd>Cmd</kbd>+<kbd>/</kbd>）。

- **插件快捷键**：点击某一行或 **修改**，再按下新的组合键。<kbd>Esc</kbd> 或 <kbd>Tab</kbd> 会取消录制。用 **清除** 取消绑定，用 **恢复默认** 移除覆盖。
- **输入行为**：两个开关，说明见[偏好与存储数据](#偏好与存储数据)。
- **输入跳转**：<kbd>PgUp</kbd> 和 <kbd>PgDn</kbd>，以只读行显示。
- **应用快捷键**：DSH 与其他插件命令的只读参考。默认收起，搜索时自动展开。

搜索框会按命令名称、显示的按键、别名或命令 id 过滤所有列表。

## 快捷键

| 操作 | 默认按键 | 默认 profile |
| --- | --- | --- |
| 打开快捷键设置 | <kbd>Ctrl</kbd>+<kbd>/</kbd>（macOS 为 <kbd>Cmd</kbd>+<kbd>/</kbd>） | 所有 profile，通过用户级覆盖实现 |
| 切换权限模式 | <kbd>Ctrl</kbd>+<kbd>Q</kbd> | DSH 桌面端：Windows、macOS |
| 降低思考强度 | <kbd>Ctrl</kbd>+<kbd>1</kbd> | DSH 桌面端：Windows、macOS、Linux |
| 提高思考强度 | <kbd>Ctrl</kbd>+<kbd>2</kbd> | DSH 桌面端：Windows、macOS、Linux |
| 打开 DeepSeek 服务状态页 | <kbd>Alt</kbd>+<kbd>A</kbd> | DSH 桌面端：Windows、macOS、Linux |
| 展开或收起任务清单 | <kbd>Ctrl</kbd>+<kbd>L</kbd> | DSH 桌面端：Windows、macOS、Linux |
| 跳到上一条 / 下一条输入 | <kbd>PgUp</kbd> / <kbd>PgDn</kbd> | 所有平台；固定不可改 |

6 个已注册命令都可以在本插件设置页改键。<kbd>PgUp</kbd> 和 <kbd>PgDn</kbd> 不是注册命令：DSH 的快捷键代码白名单不接受这两个代码，所以插件直接读取它们，并在页面上显示为只读行。它们不会出现在 DSH 自己的快捷键速查中。

桌面端的默认绑定使用字面量 <kbd>Ctrl</kbd> 与 <kbd>Alt</kbd>，不是 Cmd。因此在 macOS 上是 <kbd>Ctrl</kbd>+<kbd>Q</kbd>、<kbd>Ctrl</kbd>+<kbd>1</kbd>、<kbd>Ctrl</kbd>+<kbd>2</kbd>、<kbd>Ctrl</kbd>+<kbd>L</kbd> 和 <kbd>Option</kbd>+<kbd>A</kbd>。DSH 桌面端 Linux 没有 <kbd>Ctrl</kbd>+<kbd>Q</kbd> 的默认值；命令仍然存在，可以改为其他组合。

### Ctrl+/ 是如何接管的

<kbd>Ctrl</kbd>+<kbd>/</kbd> 原本是 DSH 内置快捷键速查的绑定。本插件不声明与之冲突的默认值。相反，当 **用 Ctrl+/ 打开本页** 开启时，插件会写入两条普通的用户级覆盖：清空 DSH 的 `shortcuts.open` 绑定，再把同一个组合给 `keyboard-shortcut.open`。

- 两条命令都会在 DSH 快捷键速查中显示为已自定义。
- 如果你此前已经自定义了 DSH 内置的 <kbd>Ctrl</kbd>+<kbd>/</kbd>，插件会尊重你的选择，不覆盖它。
- 关闭这个开关会恢复两边的默认值。在 DSH 快捷键速查中恢复任意一行的默认值，会撤销该行对应的那一半接管。
- 用 <kbd>Ctrl</kbd>+<kbd>/</kbd> 打开快捷键参考面板后再次按下，会关闭该面板，而不是在其上再打开设置页。

## 行为说明

### 切换权限模式

- 从 Host 实时读取权限目录，因此其他插件新增、重命名或移除的模式无需重启即可跟随。
- 到末尾后会回绕到第一项。当前值不在目录中（例如 `custom`，或 Host 已移除的预设）时，会前进到第一个可用模式。
- 需要打开的会话，以及提供权限预设的部署。
- 所有 Host 公布的权限模式（包括 `danger-full-access` 与 `auto`）都通过 DSH 的 `/permission` 命令立即切换。DSH 0.4.0 选择器里的风险确认只存在于选择器界面，不拦截完整的 `/permission <preset>` 命令。
- 跟随 DSH 的连接代际：重连或更换 Host 后重新读取权限目录。

### 思考强度

- 按当前模型公布的顺序步进一级。这个顺序来自模型本身，不是插件写死的列表。
- 到达两端后停住并提示已到限制，不会回绕；否则从最高档回绕可能悄悄关闭思考。
- 与输入框的模型选择器使用同一份按会话共享的模型目录，因此快捷键和界面选择器会保持一致。
- 需要打开的会话，并且模型要公布思考强度等级。可续聊（`continuable`）子代理允许使用；`one-shot` / 未知模式的子代理会被拒绝，因为其选择属于父会话。

### 服务状态页

- 在 DSH 的右侧边栏浏览器中打开 <https://status.deepseek.com/>。
- 只复用当前正在显示状态页域名的标签，或本插件刚刚打开、地址尚未落盘的标签。显示其他页面的标签不会被改动，而是在旁边新开一个标签。
- 如果右侧边栏处于收起状态，会先展开再显示标签。属于其他会话的标签会被忽略。
- 需要打开的会话和右侧边栏。

### 任务清单

- 通过点击面板自己的标题按钮，展开或收起 DSH 显示在输入框上方的任务清单。
- 当输入框区域有标记时，作用于当前会话的面板。
- 会话没有清单时提示 **当前会话没有任务清单。**

### 输入跳转

- <kbd>PgUp</kbd> 和 <kbd>PgDn</kbd> 通过 DSH 的轮次导航条跳到上一轮或下一轮；每轮以该轮第一条用户输入为锚点。
- 到达两端时提示没有上一条或下一条输入；如果当前布局没有轮次导航，则提示不可用。
- 按住修饰键、输入法组合输入期间、模态层内和终端内会忽略这两个键。终端要用它们滚动自己的回滚内容。

### Enter 手势重映射

**启用输入优化** 默认关闭。开启后，输入框的 Enter 手势会轮换：

| 手势 | 开关关闭（DSH 默认） | 开关开启 |
| --- | --- | --- |
| <kbd>Enter</kbd> | 发送 | 插入换行 |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>Enter</kbd> | 互补的 Queue/Steer | 发送 |
| <kbd>Shift</kbd>+<kbd>Enter</kbd> | 插入换行 | 互补的 Queue/Steer |

重映射只改写输入框内原始受信任 Enter 事件的修饰键标志，不调用 `preventDefault` 或 `stopPropagation`。在输入法组合输入期间、斜杠/提及菜单打开时、可编辑输入框之外、`inert` 子树内，以及 <kbd>Alt</kbd>+<kbd>Enter</kbd> 或 <kbd>Ctrl</kbd>+<kbd>Meta</kbd>+<kbd>Enter</kbd> 上，它会退让，保持 DSH 原有行为。

## 自定义快捷键

修改会通过 DSH 的快捷键注册表保存。被接受的绑定会同时出现在本页和 DSH 自己的快捷键速查中；被拒绝的绑定不会存储。页面会在发生变化的行内说明原因，包括：

- 冲突，并指出已经占用该组合的命令；
- 组合被系统保留；
- 缺少修饰键；
- 注册表无法指定该按键；
- 当前浏览器环境不支持该组合；
- 版本已过期、快捷键文件无法读取或写入失败。

本插件只编辑自己的命令。其他插件的命令以及 DSH 的固定动作会显示在 **应用快捷键** 中作为只读参考，仍由各自的设置页管理。

在 Windows/macOS Desktop 上，录制器支持一个或两个重叠按下的非修饰键，并允许不带修饰键；Web/Linux 仍要求至少一个修饰键。

## 偏好与存储数据

| 页面上的开关 | 内部键 | 默认值 |
| --- | --- | --- |
| **启用输入优化** | `optimizeComposerKeys` | 关闭 |
| **用 Ctrl+/ 打开本页** | `takeOverShortcutKey` | 开启 |

两个开关按设备和来源保存在浏览器 `localStorage` 的 `dsh.keyboard-shortcut.v1` 中，不是 Host 设置。清除站点数据会把它们恢复为上述默认值。如果存储不可用或写入失败，开关仍会在当前会话生效，但无法持久化。

快捷键覆盖由 DSH 的快捷键注册表保存，不在本插件的偏好文档里。Web 存在来源本地的 `dsh.keybindings.v1`；桌面端存在 `userData/keybindings.json`。禁用本 Bundle 不会清除这些开关，也不会清除 DSH 已保存的覆盖。

## 隐私与失败行为

- Host 半侧是一个有意留空的 `apply`：不拥有任何 Host 服务、Remote、配置 schema 或凭据，也不收集遥测。
- 浏览器半侧只读写上面描述的本地 DSH 界面与存储。它自己不发起网络请求；服务状态页快捷键只是让 DSH 的侧边栏浏览器加载 <https://status.deepseek.com/>。
- 各项集成独立降级。缺少某个服务只会让对应命令不可用；默认绑定冲突只会跳过该命令并记录警告；其余功能仍然可用。
- 状态页标签查找、任务清单开关和轮次导航会读取 DSH 的 DOM 结构，因为 DSH 没有为这些操作提供服务。如果未来的 DSH 改变这些结构，对应操作可能报告不可用，其他功能继续工作。
- 禁用 Bundle 会移除设置页、命令、固定翻页键和输入框重映射；已保存的开关和快捷键覆盖仍会保留，如上所述。

## 常见问题

- **<kbd>Ctrl</kbd>+<kbd>/</kbd> 仍然打开 DSH 的快捷键速查。** 请检查 **用 Ctrl+/ 打开本页** 是否开启。如果此前自定义过 DSH 内置的 <kbd>Ctrl</kbd>+<kbd>/</kbd>，插件会特意保留你的设置；请先恢复该命令的默认值，再把插件的开关关闭再打开。
- **Web 中桌面快捷键显示“未设置”。** 这是预期行为：这些命令在浏览器窗口中默认不绑定。点击该行，分配一个 Web 可用的组合即可。
- **DSH 桌面端 Linux 上 <kbd>Ctrl</kbd>+<kbd>Q</kbd> 没有反应。** 该平台没有默认值，请在设置页分配其他组合。
- **启用另一个插件后某个快捷键不见了。** 另一个插件已经占用了该默认组合。这个命令会被跳过并记录警告；请改绑其他组合，或停用冲突插件。
- **服务状态页新开了标签，没有复用已有标签。** 插件只复用正在显示 `status.deepseek.com` 的标签（或它刚刚打开的标签）。这是有意为之，避免在侧边栏里显示不相关的页面。

## 开发

需要 Node.js `^24.22.3 || >=26.13.1`。

```sh
npm install
npm test          # 构建校验加完整测试套件
npm run build     # 生成 lib/index.js 和 lib/client.js
npm run check     # 若已提交的 lib/ 过期则失败
npm run watch     # 源码变化时重新构建客户端半侧
```

`lib/` 是提交到仓库的构建产物。修改 `src/` 后请运行 `npm run build`，并把更新后的 `lib/` 一起提交。浏览器 Bundle 由 `scripts/build.mjs` 生成，并包在 DSH 的模块加载器注册信封中；`react` 保持外部依赖，由 DSH 提供。本地安装、测试套件说明和发布流程见 [docs/development.md](docs/development.md)。

## 文档

| 文档 | 内容 |
| --- | --- |
| [docs/shortcuts.md](docs/shortcuts.md) | 每个绑定、为什么有些默认值只限桌面端，以及边界行为 |
| [docs/design.md](docs/design.md) | 架构、DSH 集成点与失败模式 |
| [docs/development.md](docs/development.md) | 构建、测试、本地安装、验证与发布 |
| [docs/component-api.md](docs/component-api.md) | 客户端组件、服务、插槽与快捷键契约的中文参考 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 贡献流程与约定 |
| [CHANGELOG.md](CHANGELOG.md) | 版本变更历史 |

## 许可证

[MIT](LICENSE) © OZONGO
